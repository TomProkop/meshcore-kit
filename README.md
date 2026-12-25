# meshcore-kit

[MeshCore](https://github.com/meshcore-dev/MeshCore) sends messages over LoRa radio from one repeater to the next. This is a draft of rules for naming repeaters by the place where they stand, and a map that makes such names. Nobody has to follow them.

**[Open the map](https://mesh.prokopus.com/nodename/)**, click a place and get a name such as `CZ-PHA-ChodovskaTvrz` with the commands to copy. Czechia, Slovakia and Austria have the most detailed rules so far, most other countries get general ones.

The rules and the reasons for them are in [naming.md](naming.md), the habits of each country in [countries](countries). Is yours missing or wrong? [Fill in a short form](https://github.com/TomProkop/meshcore-kit/issues/new?template=country.yml).

There are also notes on [routing between countries](transit.md) and on [the Czech community](community.md).

## In other tools

[name.js](nodename/name.js) and [landmarks.js](nodename/landmarks.js) run in a browser without dependencies or keys, load them with `<script>`. `rules` is a file from [countries](countries), `address` is what Nominatim returns with `accept-language=und`.

```js
const area = findArea(address, rules.areas) ?? isoArea(address); // null when there is no code, ask for it
const landmarks = await findLandmarks({ lat, lon }); // null when Overpass is down
const [best] = suggestNames(address, area, landmarks ?? [], { short: rules.short });
nodeName({ country: 'CZ', area: area.code, ...best }); // CZ-PHA-ChodovskaTvrz
```

Run the page with `python3 -m http.server` and open `/nodename/`. Test with `node --test`.

## Licence

[MIT](LICENSE). Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.
