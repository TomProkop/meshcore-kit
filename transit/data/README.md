# Data

Each folder is one download, named by its date. The scripts read the newest one, so they work without downloading anything.

```sh
pip install numpy pillow          # only for routes.py
python3 transit/scripts/measure.py
python3 transit/scripts/routes.py # after measure.py, uses its links.csv
python3 transit/scripts/network.py
python3 transit/scripts/bridge.py # asks the analyzers for each packet
python3 transit/scripts/collect.py # a new download, about 2 GB
```

[mesh.py](../scripts/mesh.py) has functions for reading the files, `packets('cz')`, `table('map')` and `Nodes('cz').find('0560')`.

## Files

| File | Content |
|---|---|
| `cz-packets.jsonl.gz` | 40 blocks of 1000 consecutive packets, spread over a week. `sk` and `be` have 8 |
| `cz-nodes.csv` | repeaters and room servers known to the analyzer |
| `cz-observers.csv` | observers, numbered, with the position rounded to 1 km if it is known |
| `cz-channel.csv` | noise and the share of time observers were receiving and transmitting, 24 hours in steps of 5 minutes |
| `map.csv` | repeaters and room servers in Europe on the MeshCore map with their radio settings |
| `terrain/9_x_y.png` | heights in metres, 16-bit, [map tiles](https://wiki.openstreetmap.org/wiki/Slippy_map_tilenames) at zoom 9. A pixel is about 200 m. The area of the calculated routes only |

`cz` is [analyzer.meshcore.cz](https://analyzer.meshcore.cz), `sk` [analyzer.868.sk](https://analyzer.868.sk) and `be` [analyzer.on8ar.eu](https://analyzer.on8ar.eu).

A packet is one line of JSON:

| Key | Value |
|---|---|
| `at` | when the analyzer first saw it |
| `hash` | the same in all analyzers |
| `route` | 0 flood in a region, 1 flood, 2 direct, 3 direct with region codes |
| `type` | see `KINDS` in [mesh.py](../scripts/mesh.py) |
| `hash_bytes` | length of repeater hashes in the path |
| `payload` | bytes without the header and the path |
| `scope` | region, empty if none or unknown |
| `from` | repeater, only for adverts |
| `heard` | receptions: observer, path, SNR, RSSI, delay in seconds after `at` |

In floods, the path has the repeaters that the packet has passed. In direct packets, it has those that remain.

`key` is the first 4 bytes of a public key, hashes in paths are its first 1 to 3 bytes. Positions of repeaters are rounded to 100 m. `country` is empty for 1 % of repeaters on the map, mostly on the coast.

## Left out

Contents of messages, names of nodes, and companions are not here. The analyzer `meshcore-analyzer.eu`, also at `analyzer.meshdresden.eu`, forbids automated downloads, so do not add it.

## Sources

Packets and repeaters come from the public pages of the analyzers and from [map.meshcore.io](https://map.meshcore.io). Heights come from [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/), see their [attribution](https://github.com/tilezen/joerd/blob/master/docs/attribution.md). Countries are from [Natural Earth](https://www.naturalearthdata.com).
