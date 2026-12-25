# Node names

Draft of a voluntary recommendation for nodes that stay in one place, mainly new repeaters and room servers. Companions move, so name yours however you like.

    COUNTRY-AREA-Town            CZ-VYS-Zdar
    COUNTRY-AREA-Town-Suffix     CZ-VYS-Zdar-Strojirny

- **COUNTRY** – ISO 3166-1, two letters.
- **AREA** – whatever nodes in that country already use, see below.
- **Town** – town or hill, short: `Zdar`, not `Zdar-nad-Sazavou`. In a city that is its own area use the quarter: `CZ-PHA-Baba`.
- **Suffix** – optional, when the town has more nodes: quarter, building, `Room` for a room server, or the start of the public key.
- ASCII letters, digits and hyphens, 23 bytes at most. The firmware silently cuts the rest from adverts that carry a position.

## Areas

There is no worldwide list, only national habits. A country that differs from the default has a file in [countries](countries).

| Country | Area | Example |
|---|---|---|
| CZ | [region code](https://meshcore.cz/reference:regiony), so `CZ-JMK-…` sits in region `cz-jmk` | `CZ-JMK-` |
| [AT](https://meshcore.at/en/), SK | district from number plates | `AT-GF-`, `SK-BA-` |
| default (DE, CH, HU, RO…) | ISO 3166-2 letters | `DE-HE-` |
| DK, NO | postcode | `NO-1426` |

## Why

Paths and logs become readable without a map, and one filter (`CZ-JMK-`) finds a whole region.

Share of repeaters whose name starts with their country code (map.meshcore.io, December 2026):

| HU | AT | SI | SK | NL | IT | DE | PL | CZ |
|---|---|---|---|---|---|---|---|---|
| 97 % | 94 % | 93 % | 92 % | 75 % | 51 % | 42 % | 17 % | 3.5 % |

Of 866 Czech repeaters and room servers with a known position, 862 fit without a suffix and 318 are alone in their town.

## Left out

- **Czech districts** (`CZ-VYS-ZR-…`). They push 247 of the 866 names to the 23-byte limit instead of 118, and the statistical office itself has used both `BI` and `BO` for Brno-venkov.
- **Town codes.** [UN/LOCODE](https://en.wikipedia.org/wiki/UN/LOCODE) has them worldwide, but nobody would guess that Žďár is `ZNS`. OpenStreetMap has them only rarely.
- **RPT for repeaters.** 31 % of repeaters worldwide have it, but the advert already says it. `Room` is worth it when the server stands next to a repeater, 40 % of room servers use it.

## Open questions

- Every fifth Czech repeater is called `something.meshcore.cz`. The address comes from the wiki page, so it survives a rename, but the name no longer tells people about it.
