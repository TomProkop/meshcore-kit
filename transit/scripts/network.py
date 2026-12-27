"""What one observer can learn alone, what the network loses with some repeaters, and where packets get lost."""
import collections, random, statistics
from mesh import FLOOD, RESULTS, SCOPED_FLOOD, Nodes, km, packets, quantiles, write

OFTEN = 20  # packets, a link or a repeater that is used often
nodes = Nodes('cz')
floods = [p for p in packets('cz') if p['route'] in (FLOOD, SCOPED_FLOOD) and p['kind'] != 'trace']
save = lambda name, header, rows: write(RESULTS / f'{name}.csv', header, rows)

resolved = {}


def resolve(path):
    if path not in resolved:
        found = [nodes.find(short) for short in path]
        links = {(a, b) for a, b in zip(found, found[1:]) if a and b and a != b and nodes.km(a, b) < 250}
        resolved[path] = links, set(filter(None, found))
    return resolved[path]


# Links and repeaters that each observer learns from the paths it hears
links, transmissions, hours = collections.Counter(), collections.Counter(), collections.defaultdict(collections.Counter)
learned, adverts, known, by_day = (collections.defaultdict(set) for _ in range(4))
for packet in floods:
    all_links, all_repeaters = set(), set()
    for observer, path, *_ in packet['heard']:
        new, seen = resolve(path)
        all_links |= new
        all_repeaters |= seen
        learned[observer] |= new
        known[observer] |= seen
        by_day[observer, packet['at'][:10]] |= new
        if packet['kind'] == 'advert':
            adverts[observer] |= new
    links.update(all_links)
    transmissions.update(all_repeaters)
    for observer in {one[0] for one in packet['heard']}:
        hours[observer][packet['at'][:13]] += 1
often = {link for link, n in links.items() if n >= OFTEN}
repeaters = {key for key, n in transmissions.items() if n >= OFTEN}
observers = [o for o in hours if hours[o].total() >= 3000]
days = sorted({day for _, day in by_day})
part = lambda some, whole: len(some & whole) / len(whole)
rows = [['repeaters', *quantiles([part(known[o], repeaters) for o in observers], .1, .5, .9)],
        ['links', *quantiles([part(learned[o], often) for o in observers], .1, .5, .9)],
        ['links from adverts only', *quantiles([part(adverts[o], often) for o in observers], .1, .5, .9)]]
for count in range(1, len(days) + 1):
    rows.append([f'links after {count} days', *quantiles([part(set().union(*(by_day[o, day] for day in days[:count])), often) for o in observers], .1, .5, .9)])
save('one-observer', ['what', 'p10', 'median', 'p90'], [[name, *(round(x, 2) for x in shares)] for name, *shares in rows])
together, rows = set(), []
for count in range(1, 6):
    together |= max((learned[o] & often for o in observers), key=lambda one: len(one - together))
    rows.append([count, round(len(together) / len(often), 2)])
save('more-observers', ['best_observers', 'links'], rows)

# How much of the forwarding the busiest repeaters do
order = [key for key, _ in transmissions.most_common()]
save('busiest', ['repeaters', 'share_of_transmissions'], [[n, round(sum(transmissions[key] for key in order[:n]) / transmissions.total(), 2)] for n in (5, 10, 20, 50, 100, len(order))])

# The part of the network that stays connected, over links used often in both directions
graph = collections.defaultdict(set)
for a, b in often:
    if (b, a) in often:
        graph[a].add(b)
        graph[b].add(a)


def largest(dead=frozenset()):
    seen, best = set(), []
    for start in graph:
        if start in seen or start in dead:
            continue
        seen.add(start)
        part = [start]
        for one in part:
            for other in graph[one] - seen - dead:
                seen.add(other)
                part.append(other)
        best = max(best, part, key=len)
    return best


def hops(dead):
    """Median and p90 of the fewest hops between repeaters that stay connected."""
    result = []
    for start in largest(dead)[::5]:
        far, line = {start: 0}, [start]
        for one in line:
            for other in graph[one]:
                if other not in far and other not in dead:
                    far[other] = far[one] + 1
                    line.append(other)
        result += [n for n in far.values() if n]
    return quantiles(result, .5, .9)


whole = largest()
uses = collections.Counter()
for link, n in links.items():
    uses.update(dict.fromkeys(link, n))
order = [key for key, _ in uses.most_common() if key in set(whole)]  # by packets on links, it hurts more than by packets forwarded
near = lambda place: {key for key in whole if km(nodes.at[key], place) <= 40}
losses = [('nothing', set())] + [(f'{n} busiest', set(order[:n])) for n in (5, 10, 20, 50, 100)]
losses += [('40 km around Prague', near((50.087, 14.421))), ('40 km around Brno', near((49.195, 16.608))), ('40 km around Ostrava', near((49.820, 18.260)))]
rows = [[name, len(dead), round(len(largest(dead)) / (len(whole) - len(dead)), 2), *hops(dead)] for name, dead in losses]
for n in 50, 100, 200:
    shares = [len(largest(set(random.Random(seed).sample(sorted(whole), n)))) / (len(whole) - n) for seed in range(20)]
    rows.append([f'{n} random, mean of 20', n, round(statistics.mean(shares), 2), '', ''])
    rows.append([f'{n} random, worst of 20', n, round(min(shares), 2), '', ''])
save('failures', ['lost', 'repeaters', 'rest_connected', 'hops_median', 'hops_p90'], rows)
print('one repeater cuts off at most', max(len(whole) - 1 - len(largest({key})) for key in whole), 'others')

# Reception over the same links at the start of a flood and later, when more repeaters transmit at once
snr = collections.defaultdict(list)
for packet in floods:
    for observer, path, value, *_ in packet['heard']:
        last = path and nodes.find(path[-1])
        if last and value is not None:
            snr[last, observer].append(value)
median = {link: statistics.median(values) for link, values in snr.items() if len(values) >= OFTEN}
heard_by = collections.defaultdict(list)
for repeater, observer in median:
    heard_by[repeater].append(observer)
PLACES = {'first': (1, 1), 'third or fourth': (3, 4)}
counts = collections.defaultdict(lambda: [0, 0])
for packet in floods:
    proof, place, direct = collections.defaultdict(set), {}, set()
    for observer, path, *_ in packet['heard']:
        for i, short in enumerate(path, 1):
            repeater = nodes.find(short)
            if repeater in heard_by:
                proof[repeater].add(observer)
                place[repeater] = min(i, place.get(repeater, i))
                if i == len(path):
                    direct.add((repeater, observer))
    for repeater, witnesses in proof.items():
        name = next((name for name, (a, b) in PLACES.items() if a <= place[repeater] <= b), None)
        for observer in heard_by[repeater] if name else ():
            if hours[observer][packet['at'][:13]] >= OFTEN and witnesses - {observer}:
                one = counts[repeater, observer, name]
                one[0] += (repeater, observer) in direct
                one[1] += 1
rows = []
for low, high in (-8, 0), (0, 5), (5, 30):
    same = [link for link, value in median.items() if low <= value < high and all(counts[(*link, name)][1] >= 15 for name in PLACES)]
    rows.append([low, high, len(same), *(round(statistics.mean(counts[(*link, name)][0] / counts[(*link, name)][1] for link in same), 2) for name in PLACES)])
save('reception-by-place', ['snr_from', 'snr_to', 'links', 'first_repeater', 'third_or_fourth'], rows)
