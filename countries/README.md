# Countries

One file per country, named by its two-letter code. To change what the page recommends in yours, edit the file and send a pull request. For a new country also add the code to `index.json`.

A country needs a file only if it differs from the default, which takes the letters of the ISO 3166-2 code: `DE-HE-Frankfurt`. Everything except `center` is optional.

- `areas` – what OpenStreetMap calls the area and the code that goes into the name. The key can be an ISO code (`CZ-64`) or a name (`Bezirk Gänserndorf`). The first match wins.
- `center` – where the map opens.
- `lang` – language of the page, `cs` or `en`.
- `guides` – links to guides for `repeater` and `companion`, and to a `flasher` that can also configure the node.
- `regions` – each item becomes a `region put` command. `{area}` is the code from `areas`.
- `steps` – what else to do in your country. Texts by language, `{name}` is the name in lower case.
- `source` – where your community agreed on this.
- `analyzer` – a CoreScope analyzer to check whether a name is taken.

[cz.json](cz.json) uses all of it. To see what OpenStreetMap says about a place, open `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=14&lat=48.34&lon=16.72`.
