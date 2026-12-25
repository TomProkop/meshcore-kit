# Countries

How repeaters are named in each country, one file per country. The local community decides, this repository only writes it down.

If something is wrong or your country is missing, [fill in a short form](https://github.com/TomProkop/meshcore-kit/issues/new?template=country.yml), or edit the file on GitHub and send a pull request. Link to the place where it was agreed. If there is none, say so and it goes in as a habit or a proposal.

Without a file the name takes the letters of the ISO 3166-2 code, `DE-HE-Frankfurt`. A new file also needs its code in `index.json`.

Required:

- `status` – `agreed` when the community wrote it down, `common` when most repeaters are named like that, `proposed` when it is only an idea
- `checked` – when somebody last looked whether it still holds
- `source` – where to verify it
- `center` – where the map opens

Optional:

- `areas` – what OpenStreetMap calls the area and the code that goes into the name. The key can be an ISO code (`CZ-64`), a name (`Bezirk Gänserndorf`) or a postcode (`1040`). The first match wins.
- `short` – words that get shortened in names, `náměstí` to `Nám`. An empty string leaves the word out.
- `area` – `postcode` to use the postcode, `ask` when the codes are local and nobody has listed them here yet
- `example` – a name in a format this tool cannot make, it then shows the example and the source instead
- `lang` – language of the page, `cs` or `en`
- `guides` – links for `repeater` and `companion`, and a `flasher` that can also configure the node
- `regions` – each item becomes a `region put` command, `{area}` is the code from `areas`
- `steps` – what else to do in your country, texts by language, `{name}` is the name in lower case
- `analyzer` – a CoreScope analyzer to check whether a name is taken

[cz.json](cz.json) uses most of it. To see what OpenStreetMap says about a place, open `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=17&lat=48.34&lon=16.72`.
