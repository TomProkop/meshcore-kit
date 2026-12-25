# Transit between regions and countries

Notes before an experiment, not a proposal. As of 2026-12-25.

A MeshCore node finds the path to each contact by flooding, one contact at a time. That does not scale across a continent. IP solved it with hierarchy: a distant router knows the way to a prefix, not to each host. Here the prefix could be country and area.

## Limits

- A 100-byte packet takes 398 ms on the Czech preset. At 10 % duty cycle a chain of repeaters carries about 200 bit/s, shared by everyone in both directions.
- A path has 64 bytes, so 32 hops with 2-byte hashes. Repeaters drop adverts after 8 hops by default.
- A region code is an HMAC of the packet. It has no prefix and cannot be aggregated, and repeaters ignore parent regions when matching.
- A packet has room for a second code. The firmware [sends zero](https://github.com/meshcore-dev/MeshCore/blob/main/examples/simple_repeater/MyMesh.cpp) with a note to maybe use it for the home region. Several proposals below want that slot.
- Regions filter floods only. Direct packets and traces pass, but a trace needs the whole path in advance.

## Tried or proposed

- [meshcore-forwarder](https://github.com/recrof/meshcore-forwarder): in use between CZ and SK, passes selected packets only. A bridge to the EU/UK preset was [reported working](https://t.me/meshcore_cz/36926/83073) in the north in November 2026.
- [meshcore-regions-dev](https://github.com/meshcore-cz/meshcore-regions-dev): corridors by searching for colliding region codes. Needs about 300 million attempts per packet for four regions.
- [#1451](https://github.com/meshcore-dev/MeshCore/issues/1451): flood limited to a corridor of coordinates, the most discussed one.
- [#2811](https://github.com/meshcore-dev/MeshCore/issues/2811), [#4118](https://github.com/meshcore-dev/MeshCore/pull/4118), [#4135](https://github.com/meshcore-dev/MeshCore/pull/4135): several regions in one packet.
- [#3904](https://github.com/meshcore-dev/MeshCore/issues/3904): backbone bridge between regions.
- [Backbone simulation](https://onlinekb75-sys.github.io/MeshCore-MHR-advanced-Routing-V1/MHR/study/Backbone_Phase2_Study/): distance vector pays off only under conditions, a large backbone needs a regional hierarchy.
- The EU/UK preset network already crosses borders by radio alone. [Switzerland](https://www.meshcore.ch/regions/) was relaying local chats from Munich and Freiburg, so most repeaters there now drop messages without a region. `europe` is their region for long distance.
- [MeshEnvy](https://meshenvy.org/) is building a statewide radio-only network in Nevada.
- Packet radio BBSes had addresses like `OK1XYZ.#BOH.CZE.EU`. The address was a hint, the route came from local tables.

## First experiment

Take the real repeater graph, forward by `COUNTRY-AREA` and compare with the shortest path. Radio does not follow region borders, so some areas will split into islands. Drop the idea if more than 5 % of pairs fail or the median path is over 1.3 times longer.
