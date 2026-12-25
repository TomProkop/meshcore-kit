# Node names

A draft of voluntary rules, mainly for new repeaters and room servers. The [map](https://tomprokop.github.io/meshcore-kit/nodename/) makes names that follow them.

    COUNTRY-AREA-Place            CZ-VYS-HarusuvKopec
    COUNTRY-AREA-Place-Suffix     CZ-JMK-Brno-Prygl

| Part | |
|---|---|
| Country | two letters of ISO 3166-1 |
| Area | what nodes in that country already use, see [Areas](#areas) |
| Place | the hill or lake the node is on, otherwise the village or town |
| Suffix | a spot in the town, `Room` for a room server; optional |

Hyphens separate the parts and nothing else. Words of one place are joined, `CZ-JMK-Brno-NamSvobody`. Use only ASCII letters and digits.

A name has at most 23 bytes, the firmware silently cuts the rest from adverts that carry a position. If the town does not fit, shorten it: `Zdar` for Žďár nad Sázavou, `HK` for Hradec Králové. Leave it out where the area already says it, as in Prague, or where the spot is known without it, `CZ-MSK-BoltTower`.

## Which place

A small one. `CZ-PHA-Letnany` is fine for the first repeater there and useless for the fifth. The map looks 600 m around and offers `CZ-PHA-Letov` first, after the aircraft factory. The duller the place, the closer it has to be, so a castle beats a bus stop around the corner. Streets and stops named after them come after the other spots, only locals know those. The weights are in [landmarks.js](nodename/landmarks.js).

A hill counts within 300 m of the summit and at most 20 m below it. Of the 90 Czech nodes in that range a third carry the name of the hill. Of the 12 that are as close but lower only one does.

In a village its name is enough, with the town in front if it belongs to one. About 1 km from the middle the nearest spot starts to be better, `CZ-ZLK-DlouhyGrun`.

The name should lead back to one place. If the area has another one of that name, the town goes in front, or the district in front of a village, `CZ-OLK-Prostejov-Skalka`.

## Other nodes

| Node | Name | |
|---|---|---|
| companion | `OK1ABC`, `Alice` | it moves, so no place |
| second companion | `OK1ABC-2`, `OK1ABC-Mobile` | |
| room server | `CZ-JMK-Brno-Omega-Room` | half of them worldwide have "room" in the name |
| observer | `CZ-JMK-Blucina-OBS` | only if it does nothing else |
| forwarder | `CZ-JMK-Blucina-FWD` | both sides share the name |

About 1100 names on map.meshcore.io already have `OBS` or `Observer`, mostly at the end. Forwarders have no habit to follow. `GW` would clash with Welsh callsigns and `433` or `868` usually only tell the band.

Austria puts the area in front of companions too, Portugal has [its own suffixes](https://www.meshcore.pt/en/docs/help/nomenclature) for everything.

## Areas

There is no agreed list for the whole world, ISO 3166-2 is the closest thing. Of the names that start with a country code, 95 % follow it in Germany, 94 % in Romania, 78 % in Switzerland and 73 % in Hungary. Elsewhere local habits won, often because ISO has only numbers there.

| Area | Where | Example |
|---|---|---|
| ISO 3166-2 letters | DE, CH, RO, HU and wherever nothing else is known | `DE-HE-` |
| number plates | [AT](https://meshcore.at/en/), SK, SI | `AT-GF-` |
| postcode | NO, DK | `NO-1426-` |
| [MeshCore regions](https://meshcore.cz/reference:regiony) | CZ | `CZ-JMK-` is in `cz-jmk` |
| municipality | [SE](https://github.com/MrBengt666/Meshcore-naming-convention-in-Sweden), BE | `SE-BST-` |
| shortened region | IT, not in this repository yet | `IT-LOM-` |
| own format | [PT](https://www.meshcore.pt/en/docs/help/nomenclature) | `LI.LSB Olaias R4` |

OpenStreetMap knows the ISO code of a place and a [file for each country](countries) turns it into what people write, `CZ-64` into `JMK`.

## Why

Paths and logs can be read without a map and one filter, `CZ-JMK-`, finds a whole region. The town alone is not enough, only 318 of 866 Czech repeaters and room servers have theirs to themselves.

Starting with the country is common around here. Share of repeaters that do, map.meshcore.io, December 2026:

| HU | AT | SI | SK | NL | IT | DE | PL | CZ |
|---|---|---|---|---|---|---|---|---|
| 97 % | 94 % | 93 % | 92 % | 75 % | 51 % | 42 % | 17 % | 3.5 % |

The name has no effect on routing. Whether it could have one is in [transit.md](transit.md).

## Not used

- Czech districts, `CZ-VYS-ZR-`. They push 247 of the 866 names to the limit of 23 bytes instead of 118.
- [UN/LOCODE](https://en.wikipedia.org/wiki/UN/LOCODE), which was [proposed for regions](https://github.com/meshcore-dev/MeshCore/issues/2495). It has codes for towns worldwide, but nobody would guess that Žďár is `ZNS`.
- IATA codes of airports. Analyzers sort observers by them, but Plzeň has none.
- `RPT`. It is in 31 % of repeater names, but the advert already says what the node is.
- [A code of the position](transit.md#position-in-the-name). The advert has the exact one.

## Open questions

- Every fifth Czech repeater has a name that [doubles as a link to the wiki](community.md#not-agreed). New names lose that.
- The map could also work backwards, from a name to a place.
