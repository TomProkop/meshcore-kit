"""Radio settings by area and the shortest chains of repeaters between cities. Needs numpy and Pillow."""
import collections, csv, datetime, io, itertools, time, urllib.request
import numpy as np
from PIL import Image
from mesh import DATA, RESULTS, Nodes, bucket, km, position, table, write

CITIES = {
    'Prague': (50.087, 14.421), 'Brno': (49.195, 16.608), 'Vienna': (48.208, 16.373), 'Bratislava': (48.149, 17.107),
    'Budapest': (47.498, 19.040), 'Munich': (48.137, 11.575), 'Dresden': (51.050, 13.740), 'Leipzig': (51.340, 12.370),
    'Berlin': (52.520, 13.405), 'Ljubljana': (46.056, 14.505), 'Amsterdam': (52.370, 4.895),
}
PAIRS = [('Brno', 'Vienna'), ('Bratislava', 'Vienna'), ('Bratislava', 'Budapest'), ('Prague', 'Dresden'), ('Prague', 'Berlin'),
         ('Prague', 'Munich'), ('Prague', 'Ljubljana'), ('Prague', 'Amsterdam')]
LIMITS = [26, 46, 84]  # km, the median, p75 and p90 of links that messages use in Czechia
NEAR = 20  # km, a repeater this close belongs to the city
ANTENNA = 20  # m above the ground
ZOOM = 9  # of the terrain, a pixel is about 200 m

world = table('map')
newest = datetime.date.fromisoformat(max(row['updated'] for row in world))
repeaters = []
for row in world:
    is_active = newest - datetime.date.fromisoformat(row['updated']) <= datetime.timedelta(days=30)
    if row['role'] == 'repeater' and is_active and row['mhz'] and 860 < float(row['mhz']) < 880:
        repeaters.append((*position(row), f"{float(row['mhz']):.3f} SF{row['sf']}", row['country']))


def radio(area, ones):
    counts = collections.Counter(one[2] for one in ones)
    return [[area, len(ones), setting, round(n / len(ones), 2)] for setting, n in counts.most_common() if n / len(ones) >= .05]


rows = []
for country in 'CZ', 'SK', 'AT', 'DE', 'PL', 'HU', 'SI', 'HR', 'CH', 'BE', 'NL':
    rows += radio(country, [one for one in repeaters if one[3] == country])
for city, place in CITIES.items():
    rows += radio(city, [one for one in repeaters if km(one, place) <= 50])
write(RESULTS / 'radio.csv', ['area', 'repeaters', 'setting', 'share'], rows)


class Terrain:
    """Heights in metres from the public Terrain Tiles on AWS. A tile that is not in ../data/terrain is downloaded there."""

    def __init__(self):
        self.tiles = {}

    def tile(self, x, y):
        file = DATA / 'terrain' / f'{ZOOM}_{x}_{y}.png'
        if not file.exists():
            request = urllib.request.Request(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{ZOOM}/{x}/{y}.png', headers={'User-Agent': 'meshcore-kit'})
            image = Image.open(io.BytesIO(urllib.request.urlopen(request, timeout=30).read()))
            red, green, blue = np.moveaxis(np.asarray(image.convert('RGB'), dtype=np.float32), 2, 0)
            metres = np.round(red * 256 + green + blue / 256 - 32768).clip(0)  # the sea is 0
            file.parent.mkdir(exist_ok=True)
            Image.fromarray(metres.astype(np.uint16)).save(file, optimize=True)
            time.sleep(.5)
        return np.asarray(Image.open(file), dtype=np.float32)

    def height(self, lat, lon):
        size = 2 ** ZOOM * 256
        x = ((lon + 180) / 360 * size).astype(int)
        y = ((1 - np.arcsinh(np.tan(np.radians(lat))) / np.pi) / 2 * size).astype(int)
        result, key = np.empty(lat.shape, np.float32), (x // 256) * 10000 + y // 256
        for one in np.unique(key):
            if one not in self.tiles:
                self.tiles[one] = self.tile(one // 10000, one % 10000)
            here = key == one
            result[here] = self.tiles[one][y[here] % 256, x[here] % 256]
        return result


terrain = Terrain()


def distances(a, b):
    a, b = np.radians(a), np.radians(b)
    h = np.sin((b[..., 0] - a[..., 0]) / 2) ** 2 + np.cos(a[..., 0]) * np.cos(b[..., 0]) * np.sin((b[..., 1] - a[..., 1]) / 2) ** 2
    return 12742 * np.arcsin(np.sqrt(h))


def sees(a, b, high_a, high_b, length):
    """Whether the ground stays below the line between two antennas, the radio horizon included."""
    part = np.linspace(0, 1, 161)[1:-1]
    result = []
    for i in range(0, len(a), 4000):
        s = slice(i, i + 4000)
        point = a[s, None] + (b[s] - a[s])[:, None] * part[None, :, None]
        metres = length[s, None] * 1000
        line = high_a[s, None] + ANTENNA + (high_b[s] - high_a[s])[:, None] * part
        bulge = metres * part * metres * (1 - part) / (2 * 6371000 * 4 / 3)
        is_end = np.minimum(part, 1 - part) * length[s, None] < .4  # the terrain is too coarse next to the masts
        result.append(((terrain.height(point[..., 0], point[..., 1]) + bulge <= line) | is_end).all(axis=1))
    return np.concatenate(result) if result else np.empty(0, bool)


def network(a, b):
    """Repeaters around the way between two cities, the highest one of each about 3 km, and the links between them."""
    whole, best = km(CITIES[a], CITIES[b]), {}
    ones = [one for one in repeaters if km(one, CITIES[a]) + km(one, CITIES[b]) <= 1.35 * whole + 120]
    heights = terrain.height(np.array([one[0] for one in ones]), np.array([one[1] for one in ones]))
    for one, height in zip(ones, heights):
        cell = round(one[0] / .027), round(one[1] / .04)
        if cell not in best or height > best[cell][1]:
            best[cell] = one, height
    ones, heights = [one for one, _ in best.values()], np.array([height for _, height in best.values()])
    places = np.array([one[:2] for one in ones])
    first, second = np.triu_indices(len(ones), 1)
    length = np.concatenate([distances(places[i], places[i + 1:]) for i in range(len(ones) - 1)])
    close = length <= LIMITS[-1]
    first, second, length = first[close], second[close], length[close]
    visible = sees(places[first], places[second], heights[first], heights[second], length)
    ends = [{i for i, one in enumerate(ones) if km(one, CITIES[city]) <= NEAR} for city in (a, b)]
    return ones, first, second, length, visible, ends


def chain(size, first, second, ends):
    """The fewest hops from one city to the other as a list of repeaters."""
    neighbours = collections.defaultdict(list)
    for i, j in zip(first.tolist(), second.tolist()):
        neighbours[i].append(j)
        neighbours[j].append(i)
    came, front = {i: None for i in ends[0]}, list(ends[0])
    while front:
        found = next((i for i in front if i in ends[1]), None)
        if found is not None:
            way = [found]
            while came[way[-1]] is not None:
                way.append(came[way[-1]])
            return way[::-1]
        step = []
        for i in front:
            for j in neighbours[i]:
                if j not in came:
                    came[j] = i
                    step.append(j)
        front = step


rows = []
for a, b in PAIRS:
    ones, first, second, length, visible, ends = network(a, b)
    for limit in LIMITS:
        by_distance, by_terrain = (chain(len(ones), first[ok], second[ok], ends) for ok in (length <= limit, (length <= limit) & visible))
        settings = [f'{ones[i][3]} {ones[i][2]}' for i in by_terrain or []]
        rows.append([a, b, round(km(CITIES[a], CITIES[b])), limit, *(len(way) - 1 if way else '' for way in (by_distance, by_terrain)), ' > '.join(name for name, _ in itertools.groupby(settings))])
write(RESULTS / 'chains.csv', ['from', 'to', 'km', 'link_up_to_km', 'hops_by_distance', 'hops_with_terrain', 'settings_on_the_way'], rows)

# The share of links that messages really used in Czechia and that the terrain allows according to sees()
nodes, used = Nodes('cz'), []
with open(RESULTS / 'links.csv', newline='') as file:  # from measure.py
    for row in csv.DictReader(file):
        if row['network'] == 'cz' and int(row['packets']) >= 50 and int(row['km']) >= 1:
            used.append((nodes.at[row['from']], nodes.at[row['to']]))
a, b = np.array([one for one, _ in used]), np.array([other for _, other in used])
length = distances(a, b)
visible, groups = sees(a, b, terrain.height(a[:, 0], a[:, 1]), terrain.height(b[:, 0], b[:, 1]), length), collections.defaultdict(list)
for one, ok in zip(length, visible):
    groups[bucket(one, [0, 10, *LIMITS, 250])].append(ok)
write(RESULTS / 'terrain-check.csv', ['km_from', 'km_to', 'links', 'allowed_by_terrain'], [[*group, len(ones), round(sum(ones) / len(ones), 2)] for group, ones in sorted(groups.items())])
