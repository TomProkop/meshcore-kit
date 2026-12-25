# Node names

A draft, mainly for new repeaters and room servers. Nobody has to follow it. The [map](https://mesh.prokopus.com/nodename/) makes names by these rules.

    COUNTRY-AREA-Place            CZ-VYS-HarusuvKopec
    COUNTRY-AREA-Place-Suffix     CZ-JMK-Brno-Prygl

| Part | |
|---|---|
| Country | two letters of ISO 3166-1 |
| Area | what nodes in that country already use, see [Areas](#areas) |
| Place | the hill or lake the node is on, otherwise the village or town |
| Suffix | a spot in the town, optional |

Use ASCII letters and digits. Hyphens go only between the parts, words of one place are joined, `NamSvobody`.

A name has at most 23 bytes, the firmware cuts longer ones in adverts with a position. If the town is too long, shorten it, `Zdar` for Žďár nad Sázavou, or leave it out, `CZ-MSK-BoltTower`. Prague needs no town, the area says it.

## Which place

Use a hill only if the node is on top of it. The map takes hills within 300 m whose summit is at most 20 m higher.

In a town pick a castle, tower, factory, square or something else people know, up to about 600 m away. A whole quarter is too big, there will be more repeaters in it. Leave streets and bus stops for when there is nothing else. In a village use the name of the village.

If the area has two places of the same name, put the town or the district in front, `CZ-OLK-Prostejov-Skalka`.

How the map chooses is in [landmarks.js](nodename/landmarks.js).

## Other nodes

| Node | Name | |
|---|---|---|
| room server | `CZ-PHA-Hackerspace` | name of the room after the area, as in [Austria](https://meshcore.at/en/) |
| observer | `CZ-JMK-Blucina-OBS` | like a repeater, `OBS` is optional |
| forwarder | `CZ-JMK-NadrzVranov-CZ`, `CZ-JMK-NadrzVranov-EU` | the network of each side at the end, our proposal after `Border-CZ` and `Border-SK` in [ZephCore](https://github.com/recrof/ZephCore/blob/forwarder/docs/FORWARDER.md) |
| companion | `OK1ABC`, `Alice` | nickname or callsign, no place |

## Areas

There is no list for the whole world. We use what repeaters in the country already have, otherwise the letters of ISO 3166-2.

| Area | Where | Example |
|---|---|---|
| ISO 3166-2 letters | DE, CH, RO, HU and wherever nothing else is known | `DE-HE-` |
| number plates | [AT](https://meshcore.at/en/), SK, SI | `AT-GF-` |
| postcode | NO, DK | `NO-1426-` |
| [MeshCore regions](https://meshcore.cz/reference:regiony) | CZ | `CZ-JMK-` is in `cz-jmk` |
| municipality | [SE](https://github.com/MrBengt666/Meshcore-naming-convention-in-Sweden), BE | `SE-BST-` |
| shortened region | IT, not in this repository yet | `IT-LOM-` |
| own format | [PT](https://www.meshcore.pt/en/docs/help/nomenclature) | `LI.LSB Olaias R4` |

The codes are in [countries](countries).

## Who has similar names

Repeaters that start with the code of their country, from map.meshcore.io in December 2026, heard in the last 90 days:

| HU | SI | AT | SK | NL | IT | DE | PL | CZ |
|---|---|---|---|---|---|---|---|---|
| 97 % | 96 % | 94 % | 93 % | 78 % | 53 % | 45 % | 17 % | 4 % |

The name has no effect on routing.

## Not used

- Czech districts, `CZ-VYS-ZR-`. They leave too little room for the place.
- [UN/LOCODE](https://en.wikipedia.org/wiki/UN/LOCODE). It has codes for towns worldwide, but Žďár is `ZNS`.
- IATA codes of airports. Many cities have none.
- `RPT`, `Repeater` and `Room`. The advert already says what the node is.
- A code of the position. The advert has the position too.

Every fifth Czech repeater is named like `something.meshcore.cz`, which is also the address of its page on the wiki. Names by these rules do not work as a link.
