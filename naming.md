# Node names

Draft of a voluntary recommendation, mainly for new repeaters and room servers.

    COUNTRY-AREA-Place            CZ-VYS-HarusuvKopec
    COUNTRY-AREA-Place-Suffix     CZ-JMK-Brno-Prygl

- **COUNTRY** – ISO 3166-1, two letters.
- **AREA** – whatever nodes in that country already use, see below.
- **Place** – the hill or lake if the node is right on it, otherwise the village or town.
- **Suffix** – in towns the most interesting place around. Elsewhere optional. `Room` for a room server. A place that has a name of its own can stand without the town, `CZ-MSK-BoltTower`.
- Hyphens only between the parts, words of one place are joined, `CZ-JMK-Brno-NamSvobody`. Then it is clear what is a level and what is a name, and it saves bytes.
- ASCII letters and digits, words with a capital letter, codes in capitals.
- 23 bytes at most. The firmware silently cuts the rest from adverts that carry a position.

The place should be small. `CZ-PHA-Letnany` is fine for the first repeater there and useless for the fifth, so the [page](nodename/index.html) offers `CZ-PHA-Letov` first, after the aircraft factory, and the quarter or a bare town last. It looks 600 m around, multiplies the distance by how dull the place is and takes the lowest number. A castle, rock or tower counts as is, a square 1.5 times, a factory, park, church or station twice, a stop 2.5 times. Stops and stations named after a street go behind the quarter, only locals know the street. The weights are in [landmarks.js](nodename/landmarks.js).

A name should lead back to one place. Those that stand without the town are looked up in OpenStreetMap across the area. If another place there has the same name, the town goes in front, for a village its district, `CZ-OLK-Prostejov-Skalka`. If that does not fit, the name goes to the end of the list with the number of the others. A node more than 1 km from the middle of its village is named after the nearest spot first, `CZ-ZLK-DlouhyGrun`.

If the town does not fit, it is shortened: `Zdar` for Žďár nad Sázavou, `HK` for Hradec Králové. In Prague it is left out, the area already says it.

A hill counts when the node is within 300 m of the summit and at most 20 m below it. That is what people do. Of the 90 Czech nodes in that range a third carry the name of the hill, of the 12 that are as close but lower only one does.

## Other nodes

| Node | Name | |
|---|---|---|
| companion | `OK1ABC`, `Alice` | nickname or callsign, no place, it moves |
| second companion | `OK1ABC-2`, `OK1ABC-Mobile` | |
| room server | `CZ-JMK-Brno-Omega-Room` | half of them worldwide have "room" in the name |
| observer | `CZ-JMK-Blucina-OBS` | only when it does nothing else, a repeater that also observes keeps its name |
| forwarder | `CZ-JMK-Blucina-FWD` | both sides share the name |

`OBS` or `Observer` is already in about 1100 names on map.meshcore.io, mostly at the end. Forwarders between frequencies or presets have no habit to follow. `GW` starts Welsh callsigns and `433` or `868` usually just say which band a node is on, so neither says forwarder.

Austria puts its area code in front of companions too, Portugal has [its own suffixes](https://www.meshcore.pt/en/docs/help/nomenclature) for everything.

## Areas

MeshCore has no agreed list. The closest thing to a worldwide one is ISO 3166-2. Of the names that start with a country code, 95 % follow it in Germany, 94 % in Romania, 78 % in Switzerland and 73 % in Hungary. Elsewhere it lost to local habits, sometimes because ISO only has numbers there: Austria and Slovakia use number plates, Norway and Denmark postcodes, Sweden and Italy their own abbreviations.

So the area is looked up in OpenStreetMap, which tags its boundaries with ISO codes, and [countries](countries) translates it to what people write, for example `CZ-64` to `JMK`. Tools can translate it back.

Each country has a file with its status and source, these are the main kinds:

| Area | Where | Example |
|---|---|---|
| ISO 3166-2 letters | DE, CH, RO, HU, default elsewhere | `DE-HE-` |
| number plates | [AT](https://meshcore.at/en/), SK, SI | `AT-GF-`, `SK-BA-` |
| postcode | NO, DK | `NO-1426-` |
| [region codes](https://meshcore.cz/reference:regiony) | CZ, so `CZ-JMK-…` sits in region `cz-jmk` | `CZ-JMK-` |
| municipality | [SE](https://github.com/MrBengt666/Meshcore-naming-convention-in-Sweden), BE | `SE-BST-` |
| own format | [PT](https://www.meshcore.pt/en/docs/help/nomenclature) | `LI.LSB Olaias R4` |

## Why

Paths and logs become readable without a map, and one filter (`CZ-JMK-`) finds a whole region.

The long-term idea is to route between countries by `COUNTRY-AREA`, the way IP routes by prefix. MeshCore cannot do that and the name has no effect on routing today, see [transit.md](transit.md).

Share of repeaters whose name starts with their country code (map.meshcore.io, December 2026):

| HU | AT | SI | SK | NL | IT | DE | PL | CZ |
|---|---|---|---|---|---|---|---|---|
| 97 % | 94 % | 93 % | 92 % | 75 % | 51 % | 42 % | 17 % | 3.5 % |

Of 866 Czech repeaters and room servers with a known position only 318 are alone in their town, so the town is not enough.

## Left out

Czech districts (`CZ-VYS-ZR-…`) push 247 of the 866 names to the 23-byte limit instead of 118. The statistical office itself has used both `BI` and `BO` for Brno-venkov.

[UN/LOCODE](https://en.wikipedia.org/wiki/UN/LOCODE) has town codes for the whole world and was [proposed for region scopes](https://github.com/meshcore-dev/MeshCore/issues/2495), so far without an answer from the maintainers. Nobody would guess that Žďár is `ZNS`.

IATA airport codes are what analyzers sort observers by. They are fine for that, but Plzeň has none.

`RPT` is in 31 % of repeater names worldwide, but the advert already says what the node is. `Room` stays, the server often stands next to a repeater of the same name.

A code of the location at the end of the name. The advert has exact coordinates, see [transit.md](transit.md#location-code-in-the-name).

## Open questions

- Every fifth Czech repeater is called `something.meshcore.cz`. The address comes from the wiki page, so it survives a rename, but the name no longer tells people about it.
- The page could also work backwards, from `CZ-PHA-ChodovskaTvrz` to a point on the map and from `CZ-JMK` to the region.
