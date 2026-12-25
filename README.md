# meshcore-kit

[MeshCore](https://github.com/meshcore-dev/MeshCore) is firmware and a protocol for LoRa mesh networks. This repository contains draft naming rules for its repeaters and a map that generates names from a position. The rules are voluntary.

**[Name generator](https://mesh.prokopus.com/nodename/)**. The result is a name such as `CZ-PHA-ChodovskaTvrz` and the configuration commands. Czechia, Slovakia and Austria have detailed rules, most other countries use the general ones.

The rules are in [naming.md](naming.md), country data in [countries](countries). Corrections and new countries can be sent with a [form](https://github.com/TomProkop/meshcore-kit/issues/new?template=country.yml).

Notes: [routing between countries](transit.md), [the Czech community](community.md).

## In other tools

[name.js](nodename/name.js) and [landmarks.js](nodename/landmarks.js) run in a browser without dependencies or keys, load them with `<script>`. `rules` is a file from [countries](countries), `address` is what Nominatim returns with `accept-language=und`.

```js
const area = findArea(address, rules.areas) ?? isoArea(address); // null if there is no code
const landmarks = await findLandmarks({ lat, lon }); // null if Overpass is unavailable
const [best] = suggestNames(address, area, landmarks ?? [], { short: rules.short });
nodeName({ country: 'CZ', area: area.code, ...best }); // CZ-PHA-ChodovskaTvrz
```

Run the page with `python3 -m http.server` and open `/nodename/`. Test with `node --test`.

## Licence

[MIT](LICENSE). Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.
