# Routes

Calculated by [routes.py](scripts/routes.py) from repeaters that were updated on the [MeshCore map](https://map.meshcore.io) in the 30 days before 2026-12-25.

## Radio settings

Repeaters hear each other only on the same frequency and spreading factor. All of these use 62.5 kHz ([table](results/radio.csv)):

| Area | Setting |
|---|---|
| CZ | 869.432 MHz SF7 |
| SK, HU, NL | 869.618 MHz SF7 |
| AT, DE, SI, HR, CH, BE | 869.618 MHz SF8 |
| PL | 869.618 MHz SF8, 15 % SF6 |

Some cities differ from their country. SF7 has 43 % of repeaters around Leipzig, 18 % around Berlin and 16 % around Vienna.

## Chains between cities

The fewest hops from one city to the other if the longest usable link was 26, 46 or 84 km (the median, 75 % and 90 % of links in Czechia). The terrain must not block the link, with antennas 20 m above the ground ([table](results/chains.csv)):

| Route | Distance | 26 km | 46 km | 84 km | Bridges |
|---|---|---|---|---|---|
| Brno–Vienna | 111 km | 4 | 3 | 2 | CZ–AT |
| Prague–Dresden | 117 km | 16 | 4 | 3 | CZ–DE |
| Bratislava–Budapest | 161 km | – | 7 | 3 | none |
| Prague–Berlin | 280 km | – | 12 | 6 | CZ–DE |
| Prague–Munich | 300 km | – | – | 6 | CZ–DE |
| Prague–Ljubljana | 448 km | – | 20 | 11 | CZ–AT |
| Prague–Amsterdam | 710 km | 37 | 21 | 12 | CZ–DE, DE–NL |

- It is the best case. MeshCore does not look for the shortest chain, real paths in Czechia have [more hops](measurements.md#hops).
- The settings do not limit the calculation, so a chain can need more bridges where SF7 and SF8 mix.
- The result depends on single repeaters. With positions rounded to 100 m, Prague–Munich at 46 km changed from 16 hops to none.
- The model is strict. It rejects 12 to 27 % of links that messages in Czechia really use ([table](results/terrain-check.csv)).

## Links across borders

Pairs of repeaters that forwarded at least 5 packets from one to the other ([table](results/links-across-borders.csv), [all links](results/links.csv)):

| Border | Links | Median length |
|---|---|---|
| SK–HU | 107 | 128 km |
| BE–NL | 99 | 19 km |
| CZ–PL | 50 | 42 km |
| CZ–SK | 44 | 17 km |
| AT–SK | 22 | 67 km |
| BE–DE | 22 | 68 km |
| DE–NL | 20 | 57 km |

On CZ–PL and CZ–SK these are repeaters behind the border that use the Czech setting.

## Bridge between Czechia and Slovakia

Messages for the region `cs`, looked up in the analyzers of both countries by [bridge.py](scripts/bridge.py) ([table](results/bridge.csv)):

- 9 of 11 from Slovakia were heard in Czechia.
- 12 of 25 from Czechia were heard in Slovakia.

The sample is small and has only messages that somebody heard at home.
