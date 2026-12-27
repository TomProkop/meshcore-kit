"""Downloads a new snapshot into ../data/<today>. Needs about 2 GB in ../cache and takes several minutes.

python3 collect.py [cz] [sk] [be] [map]
"""
import datetime, gzip, json, sys, time, urllib.request
from mesh import CACHE, DATA, Countries, write

# Analyzer, step between pages of 1000 packets, number of pages. The steps spread them over about a week.
NETWORKS = {'cz': ('https://analyzer.meshcore.cz', 3500, 40), 'sk': ('https://analyzer.868.sk', 15000, 8), 'be': ('https://analyzer.on8ar.eu', 15000, 8)}
MAP = 'https://map.meshcore.io/api/v1/nodes'
BORDERS = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_1_states_provinces.geojson'
ROLES = {2: 'repeater', 3: 'room'}

today = datetime.date.today().isoformat()
raw, snapshot = CACHE / today, DATA / today


def get(url, file):
    if not file.exists():
        file.parent.mkdir(parents=True, exist_ok=True)
        request = urllib.request.Request(url, headers={'User-Agent': 'meshcore-kit'})
        file.write_bytes(urllib.request.urlopen(request, timeout=120).read())
        time.sleep(1.5)
    return json.load(open(file))


def place(lat, lon, digits):
    return (round(lat, digits), round(lon, digits)) if lat and lon and abs(lat) > 1 else ('', '')


def seconds(text):
    return datetime.datetime.fromisoformat(text.replace('Z', '+00:00')).timestamp()


def sizes(packet):
    """Bytes of one hash in the path and of the payload. Before the path are a header, region codes and the path length."""
    data = bytes.fromhex(packet['raw_hex'])
    at = 5 if packet['route_type'] in (0, 3) else 1
    width = (data[at] >> 6) + 1
    return width, len(data) - at - 1 - (data[at] & 63) * width


def collect_network(name):
    host, step, pages = NETWORKS[name]
    nodes = get(f'{host}/api/nodes?limit=3000', raw / name / 'nodes.json')['nodes']
    rows = []
    for node in nodes:
        if node['role'] in ROLES.values():
            at = place(node.get('lat'), node.get('lon'), 3)
            rows.append([node['public_key'][:8].upper(), node['role'], *at, countries.of(at) if at[0] else '', (node.get('last_seen') or '')[:10]])
    write(snapshot / f'{name}-nodes.csv', ['key', 'role', 'lat', 'lon', 'country', 'seen'], sorted(rows))

    seen, observers, lines = set(), {}, []
    for page in range(pages):
        for packet in get(f'{host}/api/packets?limit=1000&expand=observations&offset={page * step}', raw / name / f'packets-{page:02}.json')['packets']:
            if packet['id'] in seen or not packet.get('observations'):
                continue
            seen.add(packet['id'])
            start, heard = seconds(packet['first_seen']), []
            for one in packet['observations']:
                number = observers.setdefault(one['observer_id'].upper(), len(observers))
                heard.append([number, ' '.join(json.loads(one.get('path_json') or '[]')), one.get('snr'), one.get('rssi'), round(seconds(one['timestamp']) - start)])
            advert = json.loads(packet.get('decoded_json') or '{}')
            flags = advert.get('flags') if isinstance(advert.get('flags'), dict) else {}
            width, payload = sizes(packet)
            lines.append({
                'at': packet['first_seen'], 'hash': packet['hash'], 'route': packet['route_type'], 'type': packet['payload_type'],
                'hash_bytes': width, 'payload': payload, 'scope': packet.get('scope_name') or '',
                'from': advert['pubKey'][:8].upper() if flags.get('repeater') or flags.get('room') else '',
                'heard': sorted(heard, key=lambda one: (one[1], one[0])),
            })
    lines.sort(key=lambda line: (line['at'], line['hash']))
    with open(snapshot / f'{name}-packets.jsonl.gz', 'wb') as file, gzip.GzipFile('', 'wb', 9, file, 0) as packed:
        packed.write(''.join(json.dumps(line, separators=(',', ':')) + '\n' for line in lines).encode())

    known = {node['public_key'].upper(): place(node.get('lat'), node.get('lon'), 2) for node in nodes}
    write(snapshot / f'{name}-observers.csv', ['observer', 'lat', 'lon'], [[number, *known.get(key, ('', ''))] for key, number in observers.items()])

    if name == 'cz':  # the last 24 hours in steps of 5 minutes, other analyzers were not asked for it
        rows = []
        for key, number in observers.items():
            for one in get(f'{host}/api/observers/{key}/metrics', raw / name / f'metrics-{key}.json')['metrics'] or []:
                rows.append([number, one['timestamp'][:16], *('' if one[value] is None else one[value] for value in ('noise_floor', 'rx_airtime_pct', 'tx_airtime_pct'))])
        write(snapshot / f'{name}-channel.csv', ['observer', 'at', 'noise_dbm', 'receiving_pct', 'transmitting_pct'], sorted(rows))


def collect_map():
    rows = []
    for node in get(MAP, raw / 'map.json'):
        at, radio = place(node.get('adv_lat'), node.get('adv_lon'), 3), node.get('params') or {}
        if node['type'] in ROLES and at[0] and 35 < at[0] < 72 and -25 < at[1] < 45:
            rows.append([node['public_key'][:8].upper(), ROLES[node['type']], *at, countries.of(at), *(radio.get(key, '') for key in ('freq', 'bw', 'sf', 'cr')), node['updated_date'][:10]])
    write(snapshot / 'map.csv', ['key', 'role', 'lat', 'lon', 'country', 'mhz', 'khz', 'sf', 'cr', 'updated'], sorted(rows))


get(BORDERS, CACHE / 'borders.geojson')
countries = Countries(CACHE / 'borders.geojson')
snapshot.mkdir(parents=True, exist_ok=True)
for one in sys.argv[1:] or [*NETWORKS, 'map']:
    collect_map() if one == 'map' else collect_network(one)
