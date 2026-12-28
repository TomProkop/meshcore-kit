# meshcore-kit

[MeshCore](https://github.com/meshcore-dev/MeshCore) is firmware and a protocol for LoRa mesh networks. This repository contains a naming convention for its repeaters and a map that generates names from a position. The rules are voluntary.

**[Name generator](https://mesh.prokopus.com/nodename/)**. The result is a name such as `CZ-PHA-Chodov-Tvrz` and the configuration commands. The rules are the same everywhere, a country can override parts of them.

The rules are in [naming.md](naming.md), a proposal for the contact of the operator in [owner-info.md](owner-info.md), country data and how to correct them in [countries](countries). There is also a [list of local groups](countries/communities.json) and their links.

Notes: [routing between countries](transit) with collected data, [the Czech community](community.md).

## In other tools

A link can open the map at a position, `https://mesh.prokopus.com/nodename/?country=cz&lat=48.896&lon=16.064`. Without `country` it is the one where the position is, `lang` is the language of the page.

With `embed=1` a tool can show the page in a frame or a window and get the chosen name with the position back. The code, the parameters and the message are in the [guide on the page](https://mesh.prokopus.com/nodename/?lang=en#embed).

[name.js](nodename/name.js) and [landmarks.js](nodename/landmarks.js) are JavaScript modules without dependencies or keys, they run in a browser. This makes names for a position:

```js
import { applyRules, getArea, joinAddress, languageOf, nodeName, suggestNames } from 'https://mesh.prokopus.com/nodename/name.js';
import { findLandmarks } from 'https://mesh.prokopus.com/nodename/landmarks.js';

const [lat, lon] = [48.896, 16.064];
const load = async file => {
  const answer = await fetch(`https://mesh.prokopus.com/countries/${file}.json`);
  return answer.ok ? answer.json() : {}; // not every country and language has a file
};
const ask = async zoom => (await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&accept-language=und&zoom=${zoom}&lat=${lat}&lon=${lon}`)).json();

const border = await ask(10);
await new Promise(done => setTimeout(done, 1000)); // Nominatim allows one request per second
const detail = await ask(17);
const address = joinAddress(border.address, detail.address);

const [defaults, country] = [await load('default'), await load(address.country_code)];
const words = await load(`words/${languageOf(country, address)}`);
const rules = applyRules(applyRules(defaults, words), country, address);

const area = getArea(address, rules); // null if nobody has listed the code
const landmarks = await findLandmarks({ lat, lon }, Object.keys(defaults.words)); // null if Overpass is unavailable
const names = suggestNames(address, area, landmarks ?? [], rules)
  .map(name => nodeName({ country: address.country_code, area: area?.code, ...name })); // the best one is first, CZ-JMK-Unanov-Vodojem
```

The rules are in [countries](countries). The page does a little more in [search.js](nodename/src/search.js), it asks in English where the country does not use Latin letters and finds municipalities and hills of the same name.

The page is in React. `npm install` and `npm run dev` start it, `npm test` runs the tests. Texts are in [nodename/texts](nodename/texts), one file for each language.

## Licence

[MIT](LICENSE). The codes of Swedish municipalities come from the [Swedish convention](https://github.com/MrBengt666/Meshcore-naming-convention-in-Sweden) under CC BY-SA 4.0. Most European groups in [communities.json](countries/communities.json) come from [meshcore-info.eu](https://meshcore-info.eu) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The logo belongs to the [MeshCore](https://github.com/meshcore-dev/MeshCore) project, the [file](nodename/public/meshcore.svg) comes unchanged from [selfh.st/icons](https://github.com/selfhst/icons) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The GitHub icon is from [Octicons](https://github.com/primer/octicons) under MIT. Data about networks and terrain have their [sources](transit/data/README.md#sources) listed separately. Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.
