# Node names

Draft of a voluntary recommendation for nodes that stay in one place, mainly new repeaters and room servers. Companions move, so name yours however you like.

    COUNTRY-AREA-Place            CZ-VYS-Harusuv-Kopec
    COUNTRY-AREA-Place-Suffix     CZ-JMK-Brno-Lisen

- **COUNTRY** – ISO 3166-1, two letters.
- **AREA** – whatever nodes in that country already use, see below.
- **Place** – the hill if the node is right on it, otherwise a village, or a town with its quarter or street. A bare `Brno` is the last resort, there will be more repeaters in it. Towns lose their tail, `Zdar` is enough for Žďár nad Sázavou, and long ones become initials, `HK-Kukleny`.
- **Suffix** – optional, whatever tells it apart from the neighbours: quarter, building, `Room` for a room server, or the start of the public key.
- ASCII letters, digits and hyphens, words with a capital letter, codes in capitals.
- 23 bytes at most. The firmware silently cuts the rest from adverts that carry a position.

The [page](nodename/index.html) suggests all of this from OpenStreetMap. The hill wins within 300 m, because that is what people do: of the 102 Czech nodes that close to a named peak, 31 % already carry its name and 13 % the name of the town. Further away it turns around.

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

`RPT` is in 31 % of repeater names worldwide, but the advert already says what the node is. `Room` is worth it when the server stands next to a repeater, 40 % of room servers use it.

## Open questions

- Every fifth Czech repeater is called `something.meshcore.cz`. The address comes from the wiki page, so it survives a rename, but the name no longer tells people about it.
