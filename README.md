# meshcore-kit

[MeshCore](https://github.com/meshcore-dev/MeshCore) is firmware and a protocol for LoRa mesh networks. This repository contains a naming convention for its repeaters and a map that generates names from a position. The rules are voluntary.

**[Name generator](https://mesh.prokopus.com/nodename/)**. The result is a name such as `CZ-PHA-Chodov-Tvrz` and the configuration commands. The rules are the same everywhere, a country can override parts of them.

The rules are in [naming.md](naming.md), country data and how to correct them in [countries](countries). There is also a [list of local groups](countries/communities.json) and their links.

Notes: [routing between countries](transit) with collected data, [the Czech community](community.md).

## In other tools

[name.js](nodename/name.js) and [landmarks.js](nodename/landmarks.js) are JavaScript modules without dependencies or keys, they run in a browser. `defaults` and `country` are files from [countries](countries), `words` is the file of `languageOf(country, address)` from [countries/words](countries/words) or `{}` if it has none, `border` and `detail` are addresses from Nominatim with `accept-language=und` and `zoom` 10 and 17, with `en` where the country does not use Latin letters.

```js
import { applyRules, getArea, joinAddress, nodeName, suggestNames } from 'https://mesh.prokopus.com/nodename/name.js';
import { findLandmarks } from 'https://mesh.prokopus.com/nodename/landmarks.js';

const address = joinAddress(border, detail);
const rules = applyRules(applyRules(defaults, words), country, address);
const area = getArea(address, rules); // null if nobody has listed the code
const landmarks = await findLandmarks({ lat, lon }, Object.keys(defaults.words)); // null if Overpass is unavailable
const [best] = suggestNames(address, area, landmarks ?? [], rules);
nodeName({ country: 'CZ', area: area?.code, ...best }); // CZ-PHA-Chodov-Tvrz
```

The page is in React. `npm install` and `npm run dev` start it, `npm test` runs the tests. Texts are in [nodename/texts](nodename/texts), one file for each language.

## Licence

[MIT](LICENSE). The codes of Swedish municipalities come from the [Swedish convention](https://github.com/MrBengt666/Meshcore-naming-convention-in-Sweden) under CC BY-SA 4.0. Most European groups in [communities.json](countries/communities.json) come from [meshcore-info.eu](https://meshcore-info.eu) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The logo belongs to the [MeshCore](https://github.com/meshcore-dev/MeshCore) project, the [file](nodename/public/meshcore.svg) comes unchanged from [selfh.st/icons](https://github.com/selfhst/icons) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The GitHub icon is from [Octicons](https://github.com/primer/octicons) under MIT. Data about networks and terrain have their [sources](transit/data/README.md#sources) listed separately. Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.
