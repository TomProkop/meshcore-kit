"""Which messages for the region `cs` crossed the bridge between Czechia and Slovakia.

Looks up the packets of the snapshot by their hash in the analyzer of the other side.
"""
import json, time, urllib.request
from mesh import CACHE, RESULTS, SCOPED_FLOOD, Nodes, packets, quantiles, write

ANALYZERS = {'cz': 'https://analyzer.meshcore.cz', 'sk': 'https://analyzer.868.sk'}
OTHER = {'cz': 'sk', 'sk': 'cz'}
nodes = Nodes('cz', 'sk')


def look_up(network, code):
    """Hops of every reception, empty if nobody there heard the packet."""
    file = CACHE / 'bridge' / f'{network}-{code}.json'
    if not file.exists():
        file.parent.mkdir(parents=True, exist_ok=True)
        request = urllib.request.Request(f'{ANALYZERS[network]}/api/packets?limit=5&expand=observations&hash={code}', headers={'User-Agent': 'meshcore-kit'})
        file.write_bytes(urllib.request.urlopen(request, timeout=30).read())
        time.sleep(1.2)
    return [len(json.loads(one.get('path_json') or '[]')) for packet in json.load(open(file))['packets'] for one in packet['observations']]


rows = {}
for network in ANALYZERS:
    for packet in packets(network):
        if packet['route'] == SCOPED_FLOOD and packet['scope'] == '#cs':
            origin = next((nodes.find(path[0]) for _, path, *_ in packet['heard'] if path and nodes.find(path[0])), None)
            hops = {network: [len(path) for _, path, *_ in packet['heard']], OTHER[network]: look_up(OTHER[network], packet['hash'])}
            rows[packet['hash']] = [packet['at'], nodes.country.get(origin, ''), network.upper(), packet['kind'], *(x for side in ANALYZERS for x in (len(hops[side]), min(hops[side], default='')))]
write(RESULTS / 'bridge.csv', ['at', 'from', 'found_in', 'message', 'cz_receptions', 'cz_fewest_hops', 'sk_receptions', 'sk_fewest_hops'], sorted(rows.values()))
for origin, other in ('CZ', 6), ('SK', 4):
    ones = [row for row in rows.values() if row[1] == row[2] == origin]  # one found on the other side has crossed for sure
    print(origin, len(ones), 'messages,', sum(row[other] > 0 for row in ones), 'crossed')
