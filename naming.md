# Node names

Draft of a voluntary recommendation, mainly for new repeaters and room servers. Name your companion however you like.

    COUNTRY-AREA-Place         CZ-JMK-BO-Blucina
    COUNTRY-AREA-Place-KEY     CZ-JMK-BO-Blucina-A1B2   (only if the name is taken)

- **COUNTRY** – ISO 3166-1, two letters.
- **AREA** – whatever nodes in that country already use, see below.
- **Place** – village, hill, quarter or building. ASCII letters, digits and hyphens. A town the area code already stands for is left out: `CZ-VYS-ZR-Strojirny`, not `CZ-VYS-ZR-Zdar`.
- **KEY** – first 4 hex digits of the public key, the same ones a 2-byte path shows.
- 23 bytes at most. The firmware silently cuts the rest from adverts that carry a position.

## Areas

There is no worldwide list, only national habits, so each country keeps its own file in [countries](countries). Czechia has two levels: [region codes](https://meshcore.cz/reference:regiony), so `CZ-JMK-…` sits in region `cz-jmk`, and [district codes](https://www.czso.cz/documents/10180/201306131/32020323zkratky.pdf) of the statistical office, known from old number plates.

| Country | Area | Example |
|---|---|---|
| CZ | region and district | `CZ-JMK-BO-` |
| [AT](https://meshcore.at/en/), SK | district from number plates | `AT-GF-`, `SK-BA-` |
| DE, CH, HU, RO | ISO 3166-2 letters | `DE-HE-` |
| DK, NO | postcode | `NO-1426` |

OpenStreetMap finds the area anywhere in the world, but has letter codes only for some levels. [UN/LOCODE](https://unece.org/trade/cefact/unlocode-code-list-country-and-territory) has codes for towns worldwide, but nobody would guess them: Žďár nad Sázavou is `ZNS`, Blučina is `UCN`.

[meshcore-regions](https://github.com/marcelverdult/meshcore-regions) collects region codes worldwide, but knows only 26 % of the areas in Austrian names and none of the Danish or Norwegian ones.

## Why

Paths and logs become readable without a map, and one filter finds a whole region (`CZ-JMK-`) or district (`CZ-JMK-BO-`).

Share of repeaters whose name starts with their country code (map.meshcore.io, December 2026):

| HU | AT | SI | SK | NL | IT | DE | PL | CZ |
|---|---|---|---|---|---|---|---|---|
| 97 % | 94 % | 93 % | 92 % | 75 % | 51 % | 42 % | 17 % | 3.5 % |

Tried on all 866 Czech repeaters and room servers with a known position: every one gets a unique name, 22 need the key and 247 reach the 23-byte limit. Without the region (`CZ-BO-`) it would be 14 and 90.

## Open questions

- Every fifth Czech repeater is called `something.meshcore.cz`. The address comes from the wiki page, so it survives a rename, but the name no longer tells people about it.
