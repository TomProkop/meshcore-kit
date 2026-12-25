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

## Transit observers

An idea on paper, nobody has built it. Repeaters that connect areas would also be observers and keep a table of nodes from the adverts and packets they hear. Ordinary repeaters would not change.

- The position comes from adverts. In the Czech analyzer 840 of 884 repeaters send it.
- The next hop comes from paths that were seen to work. Coordinates know nothing about the hill in between, so they are only a fallback.
- Inside its own area a transit repeater knows single nodes, elsewhere only which repeater leads to `CZ-JMK`. A list of all 1141 Czech nodes would take about 27 s of airtime per hop (6 bytes each), the list of areas fits in one packet. That is what the start of the name would be good for.

Open problems:

- A direct message carries one byte of the recipient's key. Each value fits about 5 Czech nodes. With two bytes 99 % are unique, so transit repeaters would have to pass a longer address between themselves.
- People move and only 93 of 204 Czech companions send a position. The table would have to remember the area that heard them last.
- Adverts stop after 8 hops, so one observer sees only its surroundings. Today analyzers join the views over the internet.
- Transit repeaters need new firmware or a computer next to them.

## Location code in the name

A tile of the globe at the end of the name, such as `CZ-PHA-ZamekPrace-~8Kp2x`, was considered and left out.

- A repeater that forwards a message does not see any name, only [hashes](https://github.com/meshcore-dev/MeshCore/blob/main/src/Mesh.cpp).
- The [advert](https://github.com/meshcore-dev/MeshCore/blob/main/src/helpers/AdvertDataHelpers.cpp) that carries the name has exact coordinates in 8 bytes. The code takes 7 and is good to 600–800 m.
- With the area as a base it shrinks to 2 characters for 2–4 km or 3 for 0.4–0.8 km. The borders of areas would have to be frozen for that, and `~abc` fits only 21 of 42 sampled names.
- The place already works as a code. Of the 42 names 35 lead within 1 km of the node in an ordinary map search.

Tools that want a tile can compute it from the position. Radio amateurs know the Maidenhead locator, 145 of 64,875 repeaters and rooms on map.meshcore.io have theirs in the name.

[GPSR](https://www.usenix.org/legacy/events/nsdi05/tech/full_papers/kim/kim_html/index.html), the best known way to route by coordinates, connected 68 % of node pairs in a sensor testbed. We found no LoRa mesh where routing by position was shown to help.

## First experiment

Take the real repeater graph and compare three ways with flooding: forward by `COUNTRY-AREA`, by a corridor of coordinates, and through transit observers. Count delivered messages, transmissions and path length, and see how many observers are needed and where. Radio does not follow region borders, so some areas will split into islands. Drop an idea if more than 5 % of pairs fail or the median path is over 1.3 times longer than the shortest one.
