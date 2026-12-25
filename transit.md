# Routing between countries

Notes from reading the firmware, GitHub and Telegram. As of 2026-12-25.

## Now

- A node finds the path to a contact by flooding.
- A path has 64 bytes, so 32 hops with 2-byte hashes. Repeaters drop adverts after 8 hops by default.
- Regions limit floods only. Direct messages and traces pass.
- A packet has room for a second region code, the firmware [sends zero](https://github.com/meshcore-dev/MeshCore/blob/main/examples/simple_repeater/MyMesh.cpp).
- Networks with different radio settings do not hear each other. Czechia is on 869.432 MHz SF7, Slovakia on 869.618 MHz SF7, most of Europe on 869.618 MHz SF8.

## What people are trying

- [meshcore-forwarder](https://github.com/recrof/meshcore-forwarder) links CZ and SK. A bridge to the EU/UK preset was [reported working](https://t.me/meshcore_cz/36926/83073) in November 2026.
- [meshcore-regions-dev](https://github.com/meshcore-cz/meshcore-regions-dev), corridors across several regions.
- [#1451](https://github.com/meshcore-dev/MeshCore/issues/1451), floods limited by coordinates.
- [#2811](https://github.com/meshcore-dev/MeshCore/issues/2811), [#4118](https://github.com/meshcore-dev/MeshCore/pull/4118) and [#4135](https://github.com/meshcore-dev/MeshCore/pull/4135), more regions in one packet.
- [#3904](https://github.com/meshcore-dev/MeshCore/issues/3904), a backbone between regions.
- [Switzerland](https://www.meshcore.ch/regions/) was relaying local chats from Munich and Freiburg, so most repeaters there now drop messages without a region.

## Idea

Repeaters on the borders could also be observers and remember which way each area is. We have not tried it and it would need changes in the firmware.
