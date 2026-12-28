# Countries

Naming rules by country, as the local communities use them or as proposed here.

Corrections and new countries: a [form](https://github.com/TomProkop/meshcore-kit/issues/new?template=country.yml) or a pull request, with a link to where the rules were agreed. Without a link they are recorded as `common` or `proposed`.

[default.json](default.json) applies everywhere. A country file contains only what is different, and `overrides` in it only what is different in a part of the country. Tables such as `replace` are joined, other values are replaced.

[words](words) has one file for each language, `fr.json` is for France as well as for Geneva. `words` name things that the map often has without a name, such as a mast, a church or a school, by their OpenStreetMap tag, and are added to the names of stations and airports. Two words are written as one, `FireStation`, otherwise a short name would have only `Station` left. `sides` name the sides and the middle of a town, used where nothing else is near. `letters` are for accented letters that people write in another way than without the accent, `ue` for ü in German. Corrections by native speakers are welcome. A new language also needs its code in `index.json`, a new tag has to be in [default.json](default.json) first, empty if the word is not the same everywhere.

A new file also needs its code in `index.json`, under `offered`, or under `own` if the country has names that this tool cannot make. Such a country is not in the menu, a click on the map shows its `example` and `source`.

| Key | |
|---|---|
| `status` | `agreed` if published by the community, `common` if used by most repeaters, `proposed` otherwise |
| `checked` | date of the last check |
| `source` | where the rules are published |
| `center` | centre of the map |

These four are required, the rest is optional.

| Key | |
|---|---|
| `areas` | what OpenStreetMap calls the area and the code that goes into the name. The key can be an ISO code (`CZ-64`), a name (`Bezirk Gänserndorf`) or a postcode (`1040`). The first match wins. |
| `area` | what to use when nothing in `areas` matches: `iso` for the letters of ISO 3166-2, `postcode`, or `municipality` if `areas` lists municipalities. Only their names and ISO codes count then, not a village or a province of the same name. Without a code the name is without the area until somebody types it in. |
| `town` | `false` leaves the town out, for countries where the area is a municipality or a postcode. It stays if the code of the area is not known. |
| `roomTown` | `false` leaves the town out of names of room servers unless somebody adds it, [at.json](at.json) |
| `townLength`, `townCut` | a town up to `townLength` letters is written whole, a longer one is cut to `townCut` by rule 3 in [naming.md](../naming.md) |
| `townShort` | words to shorten in names of towns, `Wiener` to `Wr` |
| `townDrop` | words that an official name of a town starts with and people leave out, `Grad` in Grad Zagreb |
| `towns` | short names of towns that people already use, `{ "Valašské Meziříčí": "Valmez" }` |
| `overrides` | the same keys for a part of the country. It is found like `areas`, [at.json](at.json) uses it for Vienna. |
| `replace` | words that are always replaced, `náměstí` with `Nám`. An empty string leaves the word out. |
| `replaceIfLong` | words replaced only if the name would be too long, `Hauptbahnhof` with `Hbf`, `vysílač` with `Věž` |
| `words`, `sides` | only what differs from the file of the language. An empty word switches the tag off. |
| `example` | a name in a format this tool cannot make |
| `lang` | language of the page, one of [nodename/texts](../nodename/texts) |
| `localLanguage` | language of the words, if it is not the main one of the country. [ch.json](ch.json) has it in `overrides` for the French and Italian cantons. |
| `analyzer` | a CoreScope analyzer to check whether a name is taken. If it has `https://mesh.prokopus.com` in `corsAllowedOrigins`, the page shows it with the nearest repeaters, otherwise there is a link. |
| `guides` | links for `repeater`, a `glossary` and a `flasher` that can also configure the node |
| `regions` | each item becomes a `region put` command, `{area}` is the code from `areas` |
| `owner` | parts of the operator's contact in their order, out of `name`, `email`, `discord` and `telegram`, see [owner-info.md](../owner-info.md) |
| `steps` | further steps for the country, texts by language |
| `profile` | where the community keeps details of each repeater, on its wiki or elsewhere. `site` is its name shown on the page, `text` says what it is good for, `account` how to get an account, `example` an optional example. `fields` are those of `where`, `status`, `device`, `antenna`, `power`, `firmware` and `coverage` it has a use for, `template` is the text made from them and `url` the page. With `{text}` in `url` the link opens an editor with the text, without it the text is copied by hand. `{name}`, `{page}`, `{where}`, `{area}`, `{position}`, `{admin}`, `{contact}`, `{regions}` and `{date}` are known. `{page}` is the name without the country and area, in lower case and without hyphens. A part of the template with an empty value is left out. |

[cz.json](cz.json) uses most of the keys. OpenStreetMap data for a place: `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=10&accept-language=und&lat=48.34&lon=16.72`.

## Communities

[communities.json](communities.json) lists local groups all over the world with links to their websites, chats and maps, for any tool that needs them. Most of the European ones come from [meshcore-info.eu](https://meshcore-info.eu/en/community/), without descriptions and private groups. Corrections of those belong there, the rest here.

| Key | |
|---|---|
| `id` | the code of the country and a short name, groups from meshcore-info.eu keep theirs |
| `country` | ISO 3166-1 |
| `scope` | `country`, `region` or `city` |
| `region`, `location`, `radius_km` | the area of a group that is not for the whole country, its main town and approximate reach |
| `links` | `website`, `wiki`, `forum`, `discord`, `telegram`, `signal`, `matrix`, `whatsapp`, `facebook`, `reddit`, `map`, `github` and `naming` for rules of names |
| `channels` | public channels in the network |
| `languages` | ISO 639-1 |
| `last_checked` | when somebody last opened the links, missing if they could not be opened |

Links that the generator needs, such as `source`, `guides` and `analyzer`, are in the file of the country.
