# Transit between regions and countries

Notes before an experiment, not a proposal. As of 2026-12-25.

A MeshCore node finds the path to each contact by flooding, which does not scale across a continent. In IP a distant router knows the way to a prefix, not to each host. Here the prefix could be the start of the [name](naming.md), country and area.

## Limits

- A 100-byte packet takes 398 ms on the Czech preset. At 10 % duty cycle a chain of repeaters carries about 200 bit/s, shared by everyone in both directions.
- A path has 64 bytes, so 32 hops with 2-byte hashes. Repeaters drop adverts after 8 hops by default.
- A region code is an HMAC of the packet. It has no prefix and cannot be aggregated, and repeaters ignore parent regions when matching.
- A packet has room for a second code. The firmware [sends zero](https://github.com/meshcore-dev/MeshCore/blob/main/examples/simple_repeater/MyMesh.cpp) with a note to maybe use it for the home region. Several proposals below want that slot.
- Regions filter floods only. Direct packets and traces pass, but a trace needs the whole path in advance.

## Tried or proposed

- [meshcore-forwarder](https://github.com/recrof/meshcore-forwarder): in use between CZ and SK. A bridge to the EU/UK preset was [reported working](https://t.me/meshcore_cz/36926/83073) in November 2026.
- [meshcore-regions-dev](https://github.com/meshcore-cz/meshcore-regions-dev): corridors by searching for colliding region codes. Its authors expect about 300 million attempts per packet for four regions.
- [#1451](https://github.com/meshcore-dev/MeshCore/issues/1451): flood limited to a corridor of coordinates, the most discussed one.
- [#2811](https://github.com/meshcore-dev/MeshCore/issues/2811), [#4118](https://github.com/meshcore-dev/MeshCore/pull/4118), [#4135](https://github.com/meshcore-dev/MeshCore/pull/4135): several regions in one packet.
- [#3904](https://github.com/meshcore-dev/MeshCore/issues/3904): backbone bridge between regions.
- [Backbone simulation](https://onlinekb75-sys.github.io/MeshCore-MHR-advanced-Routing-V1/MHR/study/Backbone_Phase2_Study/): distance vector pays off only under conditions, a large backbone needs a regional hierarchy.
- The EU/UK preset network already crosses borders by radio alone. [Switzerland](https://www.meshcore.ch/regions/) was relaying local chats from Munich and Freiburg, so most repeaters there now drop messages without a region. `europe` is their region for long distance.
- [MeshEnvy](https://meshenvy.org/) is building a statewide radio-only network in Nevada.
- Packet radio BBSes had addresses like `OK1XYZ.#BOH.CZE.EU`. The address was a hint, the route came from local tables.

## Transit observers

Nobody has built this yet. Repeaters that connect areas would also be observers and keep a table of the nodes they hear. Ordinary repeaters would not change.

The table would take positions from adverts, which 840 of 884 repeaters in the Czech analyzer send, and next hops from paths that were seen to work. Coordinates know nothing about the hill in between, so they are only a fallback.

Inside its own area a transit repeater would know single nodes, elsewhere only which repeater leads to `CZ-JMK`. A list of all 1141 Czech nodes takes about 27 s of airtime per hop at 6 bytes each, a list of areas fits in one packet.

What is missing:

- A longer address between transit repeaters. A direct message carries one byte of the recipient's key, which fits about 5 Czech nodes. Two bytes are unique for 99 % of them.
- The last known area of people. They move, and only 93 of 204 Czech companions send a position.
- A way to join the tables. One observer hears adverts from 8 hops at most, analyzers join them over the internet.
- New firmware for the transit repeaters, or a computer next to them.

## Position in the name

Another idea was a tile of the globe at the end of the name, `CZ-PHA-Letov-~8Kp2x`. It does not help:

- Repeaters do not see names when they forward messages, only [hashes](https://github.com/meshcore-dev/MeshCore/blob/main/src/Mesh.cpp).
- The [advert](https://github.com/meshcore-dev/MeshCore/blob/main/src/helpers/AdvertDataHelpers.cpp) with the name has exact coordinates in 8 bytes. The tile takes 7 and is 600 to 800 m wide.
- Counted from the area it needs only 2 characters for 2 to 4 km or 3 for 0.4 to 0.8 km, but then the borders of areas must never change.
- The place does the same job. With the words split and abbreviations written out, a map search found 35 of 42 names from our map within 1 km of the node.

Tools can compute a tile from the position. Radio amateurs would pick the Maidenhead locator, about 150 of 64,875 repeaters and room servers on map.meshcore.io have it in the name.

Routing by coordinates has its limits too. The best known method, GPSR, [connected 68 % of node pairs](https://www.usenix.org/legacy/events/nsdi05/tech/full_papers/kim/kim_html/index.html) in a sensor testbed. The same paper describes a repair that connected all of them, but every node has to keep probing its links.

## First experiment

Take the real repeater graph and compare flooding with three others: by country and area, by a corridor of coordinates and through transit observers. Count delivered messages, transmissions and hops, and how many observers it takes. Radio does not follow region borders, so some areas will split into islands. Drop an idea if more than 5 % of pairs fail or the median path is over 1.3 times longer than the shortest one.
