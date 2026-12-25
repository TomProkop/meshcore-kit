# Node names

Draft of voluntary rules, mainly for new repeaters and room servers. The [name generator](https://mesh.prokopus.com/nodename/) follows them.

    COUNTRY-AREA-Town             CZ-VYS-Zdar
    COUNTRY-AREA-Town-Place       CZ-VYS-Zdar-Nadrazi

| Part | |
|---|---|
| Country | two letters of ISO 3166-1 |
| Area | one level, the code from the [country file](countries), otherwise the letters of ISO 3166-2 |
| Town | the municipality on whose territory the node stands |
| Place | a spot that people there know, chosen by the owner |

1. A name has at most 23 bytes, the firmware cuts longer ones in adverts with a position. It uses ASCII letters and digits. Hyphens separate the parts only, words of one part are joined, `NamSvobody`.
2. Country, area and town have only one form, so that a list can be filtered by the beginning of the name. `CZ-JMK-Brno-` finds the nodes in Brno.
3. The town ends before the first word in lower case, `Zdar` for Žďár nad Sázavou. Up to 10 letters it is written whole, `Chvalatice`, a longer one has the first 8, `HradecKr` for Hradec Králové. Where the area is a city, the quarter takes its place by its official borders, `CZ-PHA-Vysocany`.
4. Outside settlements the name of a hill, a reservoir or a known landmark replaces the town, `CZ-MSK-Praded`, `CZ-LBK-Trosky`. Outside means more than 500 m from the middle of a village and 1 km from the middle of a town or a quarter. The node stands on the summit, within 300 m and at most 20 m below it, on the reservoir or within 100 m of the landmark. A known landmark is a natural or historic place or a tourist attraction with a Wikipedia article. It does not replace a city or a municipality of the same name, `CZ-JMK-Brno-Veveri`.
5. The place can be left out only in a village. Elsewhere the town alone does not say where the node is. The place can be shortened freely, but it never stands without the town, `CZ-JMK-Brno-Tugendhat`.
6. If the area has more towns or hills of the same name, the place starts with the nearest known town, `CZ-STC-NovaVes-Kolin`.

A country can change rule 3: use the codes of towns that people there already use, or leave the town out where the areas are small.

The generator offers landmarks within about 600 m by distance and by how well known they are, such as a railway station, a castle, a square or a shopping centre. A mast, a water tower or a church does not need a name on the map if it is the only one around, `CZ-VYS-Zdar-Vysilac`. A Wikipedia article counts, and so does a bus stop named after the place. The stops themselves and streets come last. Whole words have priority over cut ones. The weights are defined in [landmarks.js](nodename/landmarks.js).

## Other nodes

| Node | Name | |
|---|---|---|
| room server | `CZ-PHA-Hackerspace` | name of the room after the area, as in [Austria](https://meshcore.at/en/) |
| observer | `CZ-JMK-Blucina-OBS` | like a repeater, `OBS` is optional |
| forwarder | `CZ-JMK-NadrzVranov-CZ`, `CZ-JMK-NadrzVranov-EU` | the network of each side at the end, a proposal based on `Border-CZ` and `Border-SK` in [ZephCore](https://github.com/recrof/ZephCore/blob/forwarder/docs/FORWARDER.md) |
| companion | `OK1ABC`, `Alice` | nickname or callsign, no place |

## Areas

There is no worldwide list, countries use what they already have.

| Area | Where | Example |
|---|---|---|
| ISO 3166-2 letters | DE, CH, RO, HU and countries without other rules | `DE-HE-` |
| number plates | [AT](https://meshcore.at/en/), SK, SI | `AT-GF-` |
| postcode | NO, DK | `NO-1426-` |
| [MeshCore regions](https://meshcore.cz/reference:regiony) | CZ | `CZ-JMK-` is in `cz-jmk` |
| municipality | [SE](https://github.com/MrBengt666/Meshcore-naming-convention-in-Sweden), BE | `SE-BST-` |
| shortened region | IT, not in this repository yet | `IT-LOM-` |
| own format | [PT](https://www.meshcore.pt/en/docs/help/nomenclature) | `LI.LSB Olaias R4` |

The codes are in [countries](countries).

## Current use

Three parts, `SK-KE-Zelezniky`, are the most common in Slovakia, Hungary and Austria. Four parts, `NL-GE-APD-Ugchelen`, are the most common in the Netherlands and Italy. The third part is mostly a village, a town or its quarter, so most of these names fit the rules.

Share of repeaters whose name starts with the country code (map.meshcore.io, December 2026, heard in the last 90 days):

| HU | SI | AT | SK | NL | IT | DE | PL | CZ |
|---|---|---|---|---|---|---|---|---|
| 97 % | 96 % | 94 % | 93 % | 78 % | 53 % | 45 % | 17 % | 4 % |

The name does not affect routing.

## Not used

- Czech districts, `CZ-VYS-ZR-`. They leave too few characters for the place.
- [UN/LOCODE](https://en.wikipedia.org/wiki/UN/LOCODE). The codes are not readable, Žďár is `ZNS`.
- IATA codes of airports. Many cities do not have one.
- `RPT`, `Repeater` and `Room`. The advert contains the node type.
- A code of the position. The advert contains the position.

One in five Czech repeaters is named `something.meshcore.cz`, which is also the address of its wiki page. Names by these rules cannot be used as an address.
