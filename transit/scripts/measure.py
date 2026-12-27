"""How far messages travel, how reliable the links are and how busy the channel is."""
import collections, datetime, statistics
from mesh import FLOOD, RESULTS, SCOPED_FLOOD, Nodes, airtime, bucket, km, packets, position, quantiles, table, write

DISTANCES = [0, 50, 100, 150, 200, 250, 300, 350, 400, 450]
LENGTHS = [0, 10, 25, 50, 90, 250]
SNRS = [-20, -8, -4, 0, 5, 30]
LONGEST = 250  # km, a longer link is a wrong position or another repeater with the same hash
OFTEN = 20

nodes, sent = Nodes('cz'), list(packets('cz'))
floods = [p for p in sent if p['route'] == FLOOD and p['kind'] != 'trace']
messages = [p for p in floods if p['kind'] != 'advert']
print(len(sent), 'packets,', sum(len(p['heard']) for p in sent), 'receptions,', sent[0]['at'], 'to', sent[-1]['at'])
save = lambda name, header, rows: write(RESULTS / f'{name}.csv', header, rows)

# Hops of the first and of the last copy that observers heard
rows = []
for kind in 'request', 'direct message', 'channel message', 'advert':
    ones = [p for p in floods if p['kind'] == kind]
    for copy, choose in ('fewest', min), ('most', max):
        hops = [choose(len(path) for _, path, *_ in p['heard']) for p in ones]
        rows.append([kind, copy, len(ones), *quantiles(hops, .5, .9, .99)])
save('hops', ['message', 'copy', 'messages', 'median', 'p90', 'p99'], rows)

# Fewest hops to an observer, by distance between the first and the last repeater
hops = collections.defaultdict(list)
for packet in messages:
    best = {}
    for observer, path, *_ in packet['heard']:
        if observer not in best or len(path) < len(best[observer]):
            best[observer] = path
    for path in filter(None, best.values()):
        first, last = nodes.find(path[0]), nodes.find(path[-1])
        distance = first and last and bucket(nodes.km(first, last), DISTANCES)
        if distance:
            hops[distance].append(len(path))
save('hops-by-distance', ['km_from', 'km_to', 'receptions', 'median', 'p90'], [[*d, len(h), *quantiles(h, .5, .9)] for d, h in sorted(hops.items())])

# The share of observers that got a flood, by distance from its first repeater
observers = {int(row['observer']): position(row) for row in table('cz-observers')}
active = collections.defaultdict(collections.Counter)
for packet in sent:
    for observer in {one[0] for one in packet['heard']}:
        active[observer][packet['at'][:13]] += 1
listens = lambda observer, packet: active[observer][packet['at'][:13]] >= OFTEN
reach = collections.defaultdict(lambda: [0, 0])
for packet in messages:
    first = collections.Counter(path[0] for _, path, *_ in packet['heard'] if path).most_common(1)
    start = first and nodes.find(first[0][0])
    if not start:
        continue
    got = {one[0] for one in packet['heard']}
    for observer, place in observers.items():
        distance = place and bucket(km(nodes.at[start], place), DISTANCES)
        if distance and listens(observer, packet):
            reach[distance][0] += observer in got
            reach[distance][1] += 1
save('reception-by-distance', ['km_from', 'km_to', 'chances', 'received'], [[*d, n, round(got / n, 2)] for d, (got, n) in sorted(reach.items())])

# How often an observer hears a repeater, counted only when another observer proves that it transmitted
snr = collections.defaultdict(list)
for packet in sent:
    if packet['route'] in (FLOOD, SCOPED_FLOOD):
        for observer, path, value, *_ in packet['heard']:
            last = path and nodes.find(path[-1])
            if last and value is not None:
                snr[last, observer].append(value)
heard_by = collections.defaultdict(list)
for (repeater, observer), values in snr.items():
    if len(values) >= OFTEN:
        heard_by[repeater].append(observer)
chances, received = collections.Counter(), collections.Counter()
for packet in sent:
    if packet['route'] not in (FLOOD, SCOPED_FLOOD):
        continue
    proof, direct = collections.defaultdict(set), set()
    for observer, path, *_ in packet['heard']:
        for i, short in enumerate(path):
            repeater = nodes.find(short)
            if repeater in heard_by:
                proof[repeater].add(observer)
                if i == len(path) - 1:
                    direct.add((repeater, observer))
    for repeater, witnesses in proof.items():
        for observer in heard_by[repeater]:
            if listens(observer, packet) and witnesses - {observer}:
                chances[repeater, observer] += 1
                received[repeater, observer] += (repeater, observer) in direct
shares = {link: received[link] / n for link, n in chances.items() if n >= 50}
length = lambda link: km(nodes.at[link[0]], observers[link[1]]) if observers[link[1]] else -1
rows = [['all', '', '', len(shares), *(round(x, 2) for x in quantiles(shares.values(), .25, .5, .75))]]
for by, limits, value in ('snr_db', SNRS, lambda link: statistics.median(snr[link])), ('km', LENGTHS, length):
    groups = collections.defaultdict(list)
    for link, share in shares.items():
        groups[bucket(value(link), limits)].append(share)
    rows += [[by, *group, len(groups[group]), *(round(x, 2) for x in quantiles(groups[group], .25, .5, .75))] for group in sorted(filter(None, groups))]
save('link-reliability', ['by', 'from', 'to', 'links', 'p25', 'median', 'p75'], rows)

# Links between repeaters that messages used, and their lengths weighted by use
rows, lengths = [], []
for network in 'cz', 'sk', 'be':
    nodes = Nodes(network)
    links = collections.Counter()
    for packet in sent if network == 'cz' else packets(network):
        if packet['route'] in (FLOOD, SCOPED_FLOOD) and packet['kind'] != 'trace':
            ends = {(nodes.find(a), nodes.find(b)) for _, path, *_ in packet['heard'] for a, b in zip(path, path[1:])}
            links.update((a, b) for a, b in ends if a and b and a != b and nodes.km(a, b) < LONGEST)
    lengths.append([network, links.total(), *(round(x) for x in quantiles([nodes.km(*link) for link in links.elements()], .5, .75, .9, .99))])
    rows += [[network, a, nodes.country[a], b, nodes.country[b], round(nodes.km(a, b)), n] for (a, b), n in links.items() if n >= 5]
save('link-lengths', ['network', 'passes', 'median', 'p75', 'p90', 'p99'], lengths)
save('links', ['network', 'from', 'from_country', 'to', 'to_country', 'km', 'packets'], sorted(rows))
borders = collections.defaultdict(list)
for network, _, start, _, end, distance, n in rows:
    if start and end and start != end:
        borders[network, *sorted((start, end))].append((distance, n))
save('links-across-borders', ['network', 'country', 'other', 'links', 'median_km', 'packets'], [[*key, len(ones), round(statistics.median(d for d, _ in ones)), sum(n for _, n in ones)] for key, ones in sorted(borders.items())])

# Air time, a flood is sent once by its author and once by every repeater that forwards it
rows = []
for size in 35, 60, 150:
    for count in 0, 10, 20, 30:
        whole = size + 2 + 2 * count
        rows.append([size, count, *(round(airtime(whole, sf, cr), 2) for sf, cr in ((7, 5), (7, 8), (8, 8)))])
save('airtime', ['payload_bytes', 'hops', 'sf7_cr5', 'sf7_cr8', 'sf8_cr8'], rows)
load = []
for kind in 'request', 'direct message', 'channel message', 'channel data', 'advert', 'path', 'anonymous request', 'response', 'ack':
    relays, cost, copies = [], [], 0
    ones = [p for p in floods if p['kind'] == kind]
    for packet in ones:
        fewest = {}  # hops before each repeater that somebody heard, the real number of repeaters is higher
        for _, path, *_ in packet['heard']:
            for i, short in enumerate(path, 1):
                fewest[short] = min(i, fewest.get(short, i))
        relays.append(len(fewest))
        cost.append(sum(airtime(2 + packet['payload'] + packet['hash_bytes'] * n) for n in [0, *fewest.values()]))
    load.append([kind, len(ones), round(statistics.median(p['payload'] for p in ones)), round(statistics.mean(relays)), round(statistics.mean(cost), 1), round(statistics.mean(cost) / (statistics.mean(relays) + 1), 2)])
save('load', ['message', 'floods', 'payload_bytes', 'repeaters', 'airtime_s', 'airtime_per_repeater_s'], load)

# What one channel message takes at one place, only copies that the observer could read
taken = collections.defaultdict(list)
for packet in floods:
    if packet['kind'] == 'channel message':
        copies = collections.defaultdict(list)
        for observer, path, *_ in packet['heard']:
            copies[observer].append(airtime(2 + packet['payload'] + packet['hash_bytes'] * len(path)))
        for observer in active:
            if listens(observer, packet):
                taken[observer].append((len(copies[observer]), sum(copies[observer])))
means = [[statistics.mean(column) for column in zip(*ones)] for ones in taken.values() if len(ones) >= 100]
save('channel-message-at-observer', ['what', 'median', 'p90', 'most'], [[name, *(round(x, 1) for x in quantiles([mean[i] for mean in means], .5, .9, 1))] for i, name in enumerate(('copies', 'airtime_s'))])

# The analyzer was read in blocks of 1000 packets, the time of a block gives the rate
moment = lambda packet: datetime.datetime.fromisoformat(packet['at']).timestamp()
spans = [moment(block[-1]) - moment(block[0]) for block in (sent[i:i + 1000] for i in range(0, len(sent), 1000))]
rate = 3600 * 1000 / statistics.median(spans)
floods_rate = rate * sum(p['route'] in (FLOOD, SCOPED_FLOOD) for p in sent) / len(sent)
one = sum(row[1] * row[5] for row in load) / sum(row[1] for row in load)
print(f'{rate:.0f} packets an hour, {floods_rate:.0f} of them floods, {one:.2f} s each, a repeater that forwards all of them transmits {floods_rate * one / 36:.1f} % of the time')

# How much of the time each observer was receiving and transmitting
busy = collections.defaultdict(lambda: ([], []))
for row in table('cz-channel'):
    if row['receiving_pct'] and row['transmitting_pct']:
        busy[int(row['observer'])][0].append(float(row['receiving_pct']))
        busy[int(row['observer'])][1].append(float(row['transmitting_pct']))
rows = [[observer, round(statistics.mean(rx), 1), *quantiles(rx, .9), max(rx), round(statistics.mean(tx), 1), max(tx)] for observer, (rx, tx) in sorted(busy.items()) if max(rx)]
save('channel', ['observer', 'receiving_mean_pct', 'receiving_p90_pct', 'receiving_max_pct', 'transmitting_mean_pct', 'transmitting_max_pct'], rows)
print('receiving, mean of 24 hours: median observer {} %, p90 {} %, most {} %'.format(*quantiles([row[1] for row in rows], .5, .9, 1)))
