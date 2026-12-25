# meshcore-kit

[MeshCore](https://github.com/meshcore-dev/MeshCore) is firmware and a protocol for LoRa mesh networks. This repository contains draft naming rules for its repeaters and a map that generates names from a position. The rules are voluntary.

**[Name generator](https://mesh.prokopus.com/nodename/)**. The result is a name such as `CZ-PHA-Chodov-Tvrz` and the configuration commands. The rules are the same everywhere, a country can override parts of them.

The rules are in [naming.md](naming.md), country data in [countries](countries). Corrections and new countries can be sent with a [form](https://github.com/TomProkop/meshcore-kit/issues/new?template=country.yml).

Notes: [routing between countries](transit.md), [the Czech community](community.md).

## In other tools

[name.js](nodename/name.js) and [landmarks.js](nodename/landmarks.js) run in a browser without dependencies or keys, load them with `<script>`. `defaults` and `country` are files from [countries](countries), `border` and `detail` are addresses from Nominatim with `accept-language=und` and `zoom` 10 and 17.

```js
const address = joinAddress(border, detail);
const rules = applyRules(defaults, country, address);
const area = findArea(address, rules.areas) ?? isoArea(address); // null if there is no code
const landmarks = await findLandmarks({ lat, lon }, Object.keys(defaults.words)); // null if Overpass is unavailable
const [best] = suggestNames(address, area, landmarks ?? [], rules);
nodeName({ country: 'CZ', area: area.code, ...best }); // CZ-PHA-Chodov-Tvrz
```

Run the page with `python3 -m http.server` and open `/nodename/`. Test with `node --test`.

## Licence

[MIT](LICENSE). Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.
