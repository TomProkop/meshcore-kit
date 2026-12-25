# Node names

A draft of voluntary rules, mainly for new repeaters and room servers. The [map](https://mesh.prokopus.com/nodename/) makes names that follow them.

    COUNTRY-AREA-Place            CZ-VYS-HarusuvKopec
    COUNTRY-AREA-Place-Suffix     CZ-JMK-Brno-Prygl

| Part | |
|---|---|
| Country | two letters of ISO 3166-1 |
| Area | what nodes in that country already use, see [Areas](#areas) |
| Place | the hill or lake the node is on, otherwise the village or town |
| Suffix | a spot in the town, optional |

Hyphens separate the parts and nothing else. Words of one place are joined, `CZ-JMK-Brno-NamSvobody`. Use only ASCII letters and digits.

A name has at most 23 bytes, the firmware silently cuts the rest from adverts that carry a position. If the town does not fit, shorten it: `Zdar` for Žďár nad Sázavou, `HK` for Hradec Králové. Leave it out where the area already says it, as in Prague, or where both do not fit, `CZ-MSK-BoltTower`.

## Which place

A small one. `CZ-PHA-Letnany` is fine for the first repeater there and useless for the fifth. The map looks 600 m around and offers `CZ-PHA-Letov` first, after the aircraft factory. The duller the place, the closer it has to be, so a castle beats a bus stop around the corner. Streets and stops named after them come after the other spots, only locals know those. The weights are in [landmarks.js](nodename/landmarks.js).

A hill counts within 300 m of the summit and at most 20 m below it. Of the 90 Czech nodes in that range a third carry the name of the hill. Of the 12 that are as close but lower only one does.

In a village its name is enough, with the town in front if it belongs to one. About 1 km from the middle the nearest spot starts to be better, `CZ-ZLK-DlouhyGrun`.

The name should lead back to one place. If the area has another one of that name, the town goes in front, or the district in front of a village, `CZ-OLK-Prostejov-Skalka`.

## Other nodes

No community has rules for all of them. These come from different places and fit together.

| Node | Name | Comes from |
|---|---|---|
| room server | `CZ-PHA-Hackerspace` | [Austria](https://meshcore.at/en/) |
| forwarder | `CZ-JMK-NadrzVranov-CZ` and `CZ-JMK-NadrzVranov-EU` | [ZephCore](https://github.com/recrof/ZephCore/blob/forwarder/docs/FORWARDER.md) has `Border-CZ` and `Border-SK` as an example, `EU` is ours |
| observer | `CZ-JMK-Blucina-OBS`, optional | about 1100 nodes worldwide, as `OBS` or `Observer` |
| companion | `OK1ABC`, `Alice` | most countries |

What stays in one place starts with the country and area, what moves does not.

A room has its own name after the area, people pick it by what it is about. Without one it is named like a repeater. Share of rooms that start with the country: AT 76 %, NL 51 %, DE 25 %, CZ 3 %.

Both sides of a forwarder have the same name and the end says which network that side is in. With [meshcore-forwarder](https://github.com/recrof/meshcore-forwarder) the names show only in its log and in analyzers, its radios send no adverts. With ZephCore each side shows on the map as a repeater. The band would not be enough, almost all of Europe is on 868 MHz in networks that do not hear each other:

| End | [Preset](https://api.meshcore.nz/api/v1/config) | Where |
|---|---|---|
| `EU` | 869.618 MHz, SF8 | most of Europe |
| `SK`, `HU`, `NL` | 869.618 MHz, SF7 | the country that side leads to |
| `CZ` | 869.432 MHz, SF7 | Czechia |

Inside one country the band or the spreading factor does, `-433` and `-868` or `-SF7` and `-SF8`. [Portugal](https://www.meshcore.pt/en/docs/help/nomenclature) writes `G4/8` and `G8/4` and its map pairs the two sides by it. 233 nodes have it, but it only works for two bands.

A second companion gets anything that tells it from the first, `OK1ABC-2` or `OK1ABC-Mobile`. Austria and the Netherlands put the country and area in front of companions too, 71 % and 37 % of them have the country.

## Areas

There is no agreed list for the whole world, ISO 3166-2 is the closest thing. Of the names that start with a country code, 95 % follow it in Romania, 94 % in Germany, 79 % in Switzerland and 74 % in Hungary. Elsewhere local habits won, often because ISO has only numbers there.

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

Paths and logs can be read without a map and one filter, `CZ-JMK-`, finds every node in the region that is named like this. The town alone is not enough, only about 320 of 866 Czech repeaters and room servers have theirs to themselves.

Starting with the country is common around here. Share of repeaters that do:

| HU | SI | AT | SK | NL | IT | DE | PL | CZ |
|---|---|---|---|---|---|---|---|---|
| 97 % | 96 % | 94 % | 93 % | 78 % | 53 % | 45 % | 17 % | 4 % |

All shares by country here are from map.meshcore.io in December 2026 and count nodes heard in the last 90 days.

The name has no effect on routing. Whether it could have one is in [transit.md](transit.md).

## Not used

- Czech districts, `CZ-VYS-ZR-`. They push 247 of the 866 names to the limit of 23 bytes instead of 118.
- [UN/LOCODE](https://en.wikipedia.org/wiki/UN/LOCODE), which was [proposed for regions](https://github.com/meshcore-dev/MeshCore/issues/2495). It has codes for towns worldwide, but nobody would guess that Žďár is `ZNS`.
- IATA codes of airports. Analyzers sort observers by them, but Plzeň has none.
- `RPT`, `Repeater` and `Room`. Almost a third of repeaters and half of rooms have it in the name, but the advert already says what the node is.
- `GW` for a forwarder clashes with Welsh callsigns.
- [A code of the position](transit.md#position-in-the-name). The advert has the exact one.

## Open questions

- Every fifth Czech repeater has a name that [doubles as a link to the wiki](community.md#not-agreed). New names lose that.
- The map could also work backwards, from a name to a place.
