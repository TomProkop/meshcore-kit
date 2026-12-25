# Node names

Draft of voluntary rules, mainly for new repeaters and room servers. The [name generator](https://mesh.prokopus.com/nodename/) follows them.

    COUNTRY-AREA-Town             CZ-VYS-Zdar
    COUNTRY-AREA-Town-Place       CZ-VYS-Zdar-Nadrazi

| Part | |
|---|---|
| Country | two letters of ISO 3166-1 |
| Area | what nodes in that country already use, see [Areas](#areas) |
| Town | town or village, in Prague the quarter. Out of cities a hill or a lake can replace it, `CZ-VYS-HarusuvKopec` |
| Place | a spot in the town, optional in villages |

Names use ASCII letters and digits. Hyphens separate the parts only, words of one place are joined, `NamSvobody`.

The town is never left out, `VilaTugendhat` alone does not say where the node is.

A name has at most 23 bytes, the firmware cuts longer ones in adverts with a position. A town longer than 8 letters is always shortened in the same way, `HK` for Hradec Králové and `Pardubic` for Pardubice, and only the main part of the name is used, `Zdar` for Žďár nad Sázavou. The rest is for the place, `CZ-JMK-Brno-DetskaNem`, `CZ-JMK-Brno-Tugendhat`. A place that cannot be shortened sensibly is not used.

## Which place

A hill is used only for nodes on the summit, that is within 300 m and at most 20 m below it.

In a town the place is any well known landmark within about 600 m, such as a railway station, a castle, a square or a shopping centre, chosen by distance and by how well known it is. A Wikipedia article counts, and so does a bus stop named after the place. The stops themselves and streets come after them. Names of whole quarters are not specific enough. In a village the name of the village is used.

If the area has more towns or hills of the same name, the district or the town goes in front, `CZ-STC-Kolin-NovaVes`.

The weights are defined in [landmarks.js](nodename/landmarks.js).

## Other nodes

| Node | Name | |
|---|---|---|
| room server | `CZ-PHA-Hackerspace` | name of the room after the area, as in [Austria](https://meshcore.at/en/) |
| observer | `CZ-JMK-Blucina-OBS` | like a repeater, `OBS` is optional |
| forwarder | `CZ-JMK-NadrzVranov-CZ`, `CZ-JMK-NadrzVranov-EU` | the network of each side at the end, a proposal based on `Border-CZ` and `Border-SK` in [ZephCore](https://github.com/recrof/ZephCore/blob/forwarder/docs/FORWARDER.md) |
| companion | `OK1ABC`, `Alice` | nickname or callsign, no place |

## Areas

There is no worldwide list. The code is the one already used in the country, otherwise the letters of ISO 3166-2.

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

Three parts, `SK-KE-Zelezniky`, are the most common in Slovakia, Hungary and Austria. Four parts, `NL-GE-APD-Ugchelen`, are the most common in the Netherlands and Italy. Slovak and Austrian areas are districts, so the area itself says where the node is. Czech regions are larger, so the town is needed.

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
