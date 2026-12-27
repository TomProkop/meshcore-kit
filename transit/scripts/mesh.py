"""Reads the collected data. The other scripts use it."""
import collections, csv, gzip, json, math, pathlib

HERE = pathlib.Path(__file__).parent.parent
DATA, RESULTS, CACHE = HERE / 'data', HERE / 'results', HERE / 'cache'
SNAPSHOT = max(DATA.glob('20*'), default=None)  # the newest one

SCOPED_FLOOD, FLOOD = 0, 1  # route types, the others are direct
KINDS = {0: 'request', 1: 'response', 2: 'direct message', 3: 'ack', 4: 'advert', 5: 'channel message', 6: 'channel data', 7: 'anonymous request', 8: 'path', 9: 'trace', 10: 'multipart', 11: 'control'}


def packets(network):
    """Packets of one network. `heard` has an entry for every reception: observer, path, SNR, RSSI, delay in s."""
    with gzip.open(SNAPSHOT / f'{network}-packets.jsonl.gz', 'rt') as file:
        for line in file:
            packet = json.loads(line)
            packet['kind'] = KINDS.get(packet['type'], 'other')
            packet['heard'] = [(observer, tuple(path.split()), *rest) for observer, path, *rest in packet['heard']]
            yield packet


def table(name):
    with open(SNAPSHOT / f'{name}.csv', newline='') as file:
        return list(csv.DictReader(file))


def position(row):
    return (float(row['lat']), float(row['lon'])) if row['lat'] else None


class Nodes:
    """Repeaters of a network and their hashes in paths. A hash that more of them share is not resolved, one byte never is."""

    def __init__(self, *networks):
        rows = {row['key']: row for network in networks for row in table(f'{network}-nodes')}
        self.at = {key: position(row) for key, row in rows.items() if row['lat']}
        self.country = {key: row['country'] for key, row in rows.items()}
        owners = collections.defaultdict(list)
        for key in rows:
            for length in (4, 6):
                owners[key[:length]].append(key)
        self.only = {short: keys[0] for short, keys in owners.items() if len(keys) == 1 and keys[0] in self.at}

    def find(self, short):
        return self.only.get(short.upper())

    def km(self, a, b):
        return km(self.at[a], self.at[b])


def km(a, b):
    p, q = math.radians(a[0]), math.radians(b[0])
    h = math.sin((q - p) / 2) ** 2 + math.cos(p) * math.cos(q) * math.sin(math.radians(b[1] - a[1]) / 2) ** 2
    return 12742 * math.asin(math.sqrt(h))


def airtime(size, sf=7, cr=5, khz=62.5, preamble=32):
    """Seconds on the air, cr is 5 to 8."""
    symbol = 2 ** sf / (khz * 1000)
    slow = 1 if symbol > .016 else 0
    payload = 8 + max(math.ceil((8 * size - 4 * sf + 44) / (4 * (sf - 2 * slow))) * cr, 0)
    return (preamble + 4.25 + payload) * symbol


def quantiles(values, *shares):
    values = sorted(values)
    return [values[min(len(values) - 1, int(share * len(values)))] for share in shares]


def bucket(value, limits):
    """The (from, to) that the value falls in, None outside."""
    return next(((a, b) for a, b in zip(limits, limits[1:]) if a <= value < b), None)


def write(path, header, rows):
    path.parent.mkdir(exist_ok=True)
    with open(path, 'w', newline='') as file:
        out = csv.writer(file, lineterminator='\n')
        out.writerow(header)
        out.writerows(rows)
    print(path.name, len(rows))


class Countries:
    """The country of a position, borders are from Natural Earth."""

    def __init__(self, file):
        self.cells = collections.defaultdict(list)
        for feature in json.load(open(file))['features']:
            shape = feature['geometry']
            for polygon in shape['coordinates'] if shape['type'] == 'MultiPolygon' else [shape['coordinates']]:
                ring = polygon[0]
                lons, lats = [p[0] for p in ring], [p[1] for p in ring]
                for x in range(math.floor(min(lons)), math.floor(max(lons)) + 1):
                    for y in range(math.floor(min(lats)), math.floor(max(lats)) + 1):
                        self.cells[x, y].append((ring, feature['properties']['iso_a2']))

    def of(self, place):
        lat, lon = place
        for ring, code in self.cells[math.floor(lon), math.floor(lat)]:
            inside = False
            for (x1, y1), (x2, y2) in zip(ring, ring[-1:] + ring[:-1]):
                if (y1 > lat) != (y2 > lat) and lon < (x2 - x1) * (lat - y1) / (y2 - y1) + x1:
                    inside = not inside
            if inside:
                return code
        return ''
