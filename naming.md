# Node names

Draft. For repeaters and room servers; name your companion however you like.

    COUNTRY-AREA-Place         CZ-JMK-Blucina
    COUNTRY-AREA-Place-KEY     CZ-JMK-Blucina-A1B2   (only if the name is taken)

- **COUNTRY** – ISO 3166-1, two letters.
- **AREA** – the region code your country already uses, see [meshcore-regions](https://github.com/marcelverdult/meshcore-regions). `CZ-JMK-…` sits in region `cz-jmk`.
- **Place** – town, hill, district or building. ASCII letters, digits and hyphens.
- **KEY** – first 4 hex digits of the public key, the same ones a 2-byte path shows.
- 23 bytes at most. The firmware silently cuts the rest from adverts that carry a position.

## Why

Paths and logs become readable without a map, and one filter (`CZ-JMK-`) finds a whole region.

Share of repeaters whose name starts with their country code (map.meshcore.io, December 2026):

| HU | AT | SI | SK | NL | IT | DE | PL | CZ |
|---|---|---|---|---|---|---|---|---|
| 97 % | 94 % | 93 % | 92 % | 75 % | 51 % | 42 % | 17 % | 3.5 % |

Tried on all 866 Czech repeaters and room servers with a known position: every one gets a unique name, 14 need the key, 84 have to shorten the place.

## Open questions

- Austria and Slovakia use district plate codes (`AT-BN-`, `SK-BA-`), most of them missing from the catalog.
- Every fifth Czech repeater is called `something.meshcore.cz`. The address comes from the wiki page, so it survives a rename, but the name no longer tells people about it.
