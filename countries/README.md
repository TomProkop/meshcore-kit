# Countries

Naming rules by country. They are decided by the local communities and recorded here.

Corrections and new countries: a [form](https://github.com/TomProkop/meshcore-kit/issues/new?template=country.yml) or a pull request, with a link to where the rules were agreed. Without a link they are recorded as `common` or `proposed`.

Without a file the name takes the letters of the ISO 3166-2 code, `US-CA-Oakland`. A new file also needs its code in `index.json`.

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
| `area` | `postcode` to use the postcode, `ask` if the codes are local and nobody has listed them here yet |
| `short` | words to shorten, `náměstí` to `Nám`. An empty string leaves the word out. |
| `stations` | words for a `train` and a `subway` station. OpenStreetMap calls a station by its town only. |
| `example` | a name in a format this tool cannot make. It shows the example and the source instead. |
| `lang` | language of the page, `cs` or `en` |
| `analyzer` | a CoreScope analyzer to check whether a name is taken |
| `guides` | links for `repeater`, `companion`, a `glossary` and a `flasher` that can also configure the node |
| `regions` | each item becomes a `region put` command, `{area}` is the code from `areas` |
| `steps` | further steps for the country, texts by language. `{name}` is the name in lower case. |

[cz.json](cz.json) uses most of the keys. OpenStreetMap data for a place: `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=17&lat=48.34&lon=16.72`.
