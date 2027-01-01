# MeshCore node naming convention

Draft of rules for repeaters and room servers. The [name generator](https://mesh.prokopus.com/nodename/) follows them.

    COUNTRY-AREA-Town-Place       CZ-ZR-Zdar-Nadrazi
    COUNTRY-AREA-Landmark         CZ-BR-Praded, only outside settlements

## Principles

The rules and the generator follow these principles and change only within them.

| Principle | Reason |
|---|---|
| A name is specific, so names with a place go first, also for the only node in a village. The owner can leave the place out. | The network will get denser and a name with a place fits also when others come. Somebody who does not want to say where the node is can use the town alone, the next node there adds its place. |
| Being specific is more important than being short. A name may use all 23 bytes. | One character adds about 3 ms to an advert of about 450 ms, calculated for SF7 and 62.5 kHz. |
| Country, area and town always have the same form and order. | Lists can be filtered and grouped by the beginning of the name. |
| The shape is the same in all countries, the codes of areas are those that people there already use. Where most repeaters follow their own rules, the country file is adapted to them. | People there have little or nothing to change. |
| No spaces, hyphens only between the parts. | The parts can be told apart. |
| An address on the web is not a part of the name. In Czechia a repeater should have a page on the wiki, which also [gives it an address](https://meshcore.cz/komunita:prispivani), `zdarnadrazi.meshcore.cz`. | The pages are a register of repeaters. In the name `.meshcore.cz` would take 12 of 23 bytes. |
| The rules are voluntary and mainly for new nodes. | People know the established names. |
| The generator has one general algorithm without exceptions for single towns. Differences between countries are data in [countries](countries). | It has to work everywhere, also where nobody has prepared anything. |
| The generator needs no keys, server of its own or scheduled jobs. | Anybody can run it or build it into another tool. |

## Rules

| Part | |
|---|---|
| Country | two letters of ISO 3166-1 |
| Area | the code from the [country file](countries), otherwise the letters of ISO 3166-2. It has one level, in Germany two. Where the codes are only numbers and nobody has listed others, it is left out, `BG-Samokov-Borovets`. |
| Town | the municipality on whose territory the node stands, in Poland the village |
| Place | a spot that people there know, chosen by the owner |

1. A name has at most 23 bytes, the firmware cuts longer ones in adverts with a position. It uses ASCII letters and digits, an accent is dropped and a German umlaut is written with an `e`, `Fuerth`. Where people write in another script, the English name is used, `BG-Sofia`. Words of one part are joined, `NamSvobody`.
2. `CZ-BM-Brno-` finds the nodes in Brno. The number of a second node in the same place is at the very end, `CZ-BM-Brno-Spilberk2`.
3. The town ends before the first word in lower case or a bracket, `Zdar` for Žďár nad Sázavou. Up to 10 letters it is written whole, `Chvalatice`, a longer one has the first 4 letters of each of its first two words, `HavlBrod` for Havlíčkův Brod. If one of them is shorter, the other one gets its letters, `BadSalzu`, and a single word has the first 8, `Troskoto`. A second word of two letters is skipped. Saint, Sankt and Sint are written `St`, `StPoelten`. Short names that people already use go first, `Valmez` for Valašské Meziříčí, they are listed in [countries](countries). Where the area is a city, the quarter takes its place by its official borders, `CZ-P9-Vysocany`.
4. Outside settlements the name of a hill, a lake or a known landmark replaces the town, `CZ-BR-Praded`, `CZ-SM-Trosky`. The node stands on the summit, on the lake or within 100 m of the landmark, and more than 1 km from the middle of the nearest settlement. 500 m from a village is enough if the place has a Wikipedia article or if its name does not fit after the town, `CZ-LI-KyselinciKopec`. The name must be the only one in the area, otherwise the town stays, `CZ-FM-Krasna-Kycera`. A village of the same name does not matter if the place is open to visitors, `CZ-BO-Pernstejn`.
5. If there is nothing to name the place after, it is the side of the town, `SK-MA-Stupava-Sever`. The place can be shortened freely, but it never stands without the town, `CZ-BM-Brno-Tugendhat`.
6. If the area has more municipalities of the same name, the place starts with the district. It does not if the area is the district itself, there the place tells them apart.

In rule 4 the summit means within 300 m of it and at most 20 m below. More than 1 km from a town it is also within 200 m and at most 40 m below, or within 500 m of a hill with a Wikipedia article and at most 20 m below. A summit on a border has its name in the language of the country, `CZ-TU-Snezka` and not `Sniezka`. A known landmark is a natural or historic place or a tourist attraction with a Wikipedia article. It does not replace a city, `CZ-BM-Brno-Veveri`, or a municipality of the same name.

A country can change rule 3: use the codes of towns that people there already use, leave the town out where the areas are small, or shorten it more where the code of the area is long, `DE-BW-SIG-BadSau-Rathau`.

The generator puts the hill first if the node stands on it, `CZ-PM-Plzen-VelkHomolka`. A long name of a hill is shortened as on maps, `ZelKopec` for Zelený kopec. Then it offers landmarks within about 600 m by distance and by how well known they are, such as a railway station, a castle, a transmitter or a fire station. A Wikipedia article counts, and so does a bus stop named after the place. The part of the town comes before everything that is not close or well known. Companies, restaurants and shops are lower. A name also goes down if it has the same word as one before it or if it is the third one of its kind. Streets come last. A cut name counts for less than a whole one. Of a long famous name the first word can be used, `US-NY-Manhattan-Empire`. A transmitter, a water tower, a church or a school does not need a name on the map if it is within 100 m or the only one around, `CZ-HK-Chlumec-Skola`, in countries that have listed the words. The more of them the town has within 2 km, the lower the word is, so a school in a larger town has its own name, `CZ-ZR-Zdar-4ZS`. Outside cities, if nothing is near, it is the side of the town where the node stands, or its middle up to 150 m from the centre. The town alone is always offered as the last one. The weights are in [landmarks.js](nodename/landmarks.js), the order in [name.js](nodename/name.js).

## Other nodes

| Node | Name | |
|---|---|---|
| room server | `CZ-ZR-Zdar-Hackerspace` | name of the room after the town. A room for the whole area can be without the town, `CZ-ZR-Hackerspace`, in [Austria](https://meshcore.at/en/) they all are. |
| observer | `CZ-BM-Brno-Omega-OBS` | like a repeater, `OBS` is optional |
| forwarder | `CZ-ZN-NadrzVranov-CZ`, `CZ-ZN-NadrzVranov-EU` | the network of each side at the end, a proposal based on `Border-CZ` and `Border-SK` in [ZephCore](https://github.com/recrof/ZephCore/blob/forwarder/docs/FORWARDER.md) |
| companion | `OK1ABC`, `Alice` | nickname or callsign, no place |

## Areas

There is no worldwide list, countries use what they already have.

| Area | Where | Example |
|---|---|---|
| ISO 3166-2 letters | CH, RO, HU and countries without other rules | `CH-ZH-` |
| number plates | [AT](https://meshcore.at/en/), [SK](https://mesh.om3kff.sk/settings.html), PL, HR | `AT-GF-` |
| ISO 3166-2 letters and the number plate | [DE](https://meshcore-hessen.de/wp-content/uploads/2026/10/MeshCore_Hessen_Repeater_Handbuch_2026.pdf) | `DE-HE-GI-` |
| county, the largest town apart | LT | `LT-VM-` is Vilnius, `LT-VA-` the rest of its county |
| department | FR, where people write `FR29-` | `FR-29-` |
| [shortened region](https://www.meshcoreitalia.it/regional-scope/) | IT | `IT-LOM-` |
| [districts by the statistical office](<https://csu.gov.cz/docs/107508/342e3580-4b21-bd1b-5df1-f8e04fd6abc4/33012620z.pdf>), in Prague its ten parts `P1` to `P10` | CZ | `CZ-ZR-`, its MeshCore region is still `cz-vys` |
| postcode | NO, DK | `NO-1426-` |
| municipality by UN/LOCODE | [BE and NL](https://nodenet.be/instellingen/naam-repeater/) | `BE-BRU-` |
| none | SI and countries where nobody has listed the codes | `SI-Maribor-` |
| own format | [PT](https://www.meshcore.pt/en/docs/help/nomenclature) | `LI.LSB Olaias R4` |
| own format, a proposal | [SE](https://github.com/MrBengt666/Meshcore-naming-convention-in-Sweden) | `SE-BST-KattvkRep1-EF34` |

The codes listed so far are in [countries](countries).

## Current use

Three parts, `SK-KE-Zelezniky`, are the most common in Slovakia, Hungary and Austria. Four parts, `IT-LOM-Milano-Duomo`, are the most common in Italy and the Netherlands. The third part is mostly a village, a town or its quarter, so most of these names fit the rules. In Germany four of five names with the state have the number plate of the district after it, `DE-NW-DO-`. In Poland 40 % of names start with the number plate of the district, mostly without the country, `LPU` or `KRA`.

Share of repeaters whose name starts with the country code (map.meshcore.io, December 2026, heard in the last 90 days):

| HU | SI | AT | SK | NL | IT | DE | PL | CZ |
|---|---|---|---|---|---|---|---|---|
| 97 % | 96 % | 94 % | 92 % | 75 % | 53 % | 42 % | 16 % | 3 % |

The name does not affect routing.

## Not used

- Czech regions, `CZ-VYS-`. Of 23 people who voted in the Czech group in December 2026, 9 were for districts, 8 for regions and 8 for no rules, two of them for more than one. Districts are a character shorter and only two pairs of towns in one district have the same name, in regions 345 towns do.
- [UN/LOCODE](https://en.wikipedia.org/wiki/UN/LOCODE) in countries that do not use it yet. The codes are not readable, Žďár is `ZNS`.
- IATA codes of airports. Many cities do not have one.
- `RPT`, `Repeater` and `Room`. The advert contains the node type.
- A code of the position. The advert can contain the position.
- The power source, `SOL` or `Solar`. There is no common mark and it takes characters from the place.

One in five Czech repeaters has the address in its name, `something.meshcore.cz`.
