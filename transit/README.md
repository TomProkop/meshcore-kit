# Routing between countries

Can a message get to another European country over radio, and what is missing for it. As of 2026-12-27.

- [measurements.md](measurements.md): how far messages get, how reliable the links are, how busy the channel is
- [routes.md](routes.md): radio settings of countries, chains of repeaters between cities, links and bridges across borders
- [tests.md](tests.md): what to measure next
- [data](data): collected packets, repeaters and terrain, with a description of the files
- [results](results): tables that the [scripts](scripts) calculate from the data

## Summary

- Floods get across the whole of Czechia, 200 to 450 km over 10 and more hops. Too many hops is not what stops them.
- Different radio settings do. Slovakia, Hungary and a part of Vienna can hear each other and messages cross their borders. Czechia needs a bridge in every direction.
- Open floods across several countries would fill the channel. Whatever crosses a border has to be limited to a region and filtered.
- Direct messages over many hops are the open question. A repeater forwards them once and does not check that the next one heard it. Nobody has published how many arrive, [test 1](tests.md#1-direct-messages-between-czechia-and-slovakia) would show it.

## How a message gets there

Checked in the firmware source.

- The first message to a contact is a flood. The recipient returns the path and the next messages go only through the repeaters on it. Channel messages are always floods.
- The sender repeats a message without a confirmation, repeaters do not.
- A path has 64 bytes, so 32 hops with 2-byte hashes and 21 with 3-byte ones.
- Repeaters drop floods after 64 hops by default, adverts after 8. Contacts from far away have to be exchanged as a link or a QR code.
- Regions limit floods only. Packets sent along a known path and traces pass.
- A packet has room for a second region code, the firmware [sends zero](https://github.com/meshcore-dev/MeshCore/blob/main/examples/simple_repeater/MyMesh.cpp).

## Projects and proposals

All the proposals for the firmware were open on 2026-12-27.

- [meshcore-forwarder](https://github.com/recrof/meshcore-forwarder) links CZ and SK. A bridge to the EU/UK preset was [reported working](https://t.me/meshcore_cz/36926/83073) in November 2026.
- [#2980](https://github.com/meshcore-dev/MeshCore/pull/2980), [#2670](https://github.com/meshcore-dev/MeshCore/pull/2670) and [#2367](https://github.com/meshcore-dev/MeshCore/pull/2367), a repeater sends a direct message again if it does not hear the next one forward it. [#4011](https://github.com/meshcore-dev/MeshCore/issues/4011) asks for the same for confirmations.
- [#1451](https://github.com/meshcore-dev/MeshCore/issues/1451), floods limited by coordinates.
- [#2811](https://github.com/meshcore-dev/MeshCore/issues/2811), [#4118](https://github.com/meshcore-dev/MeshCore/pull/4118) and [#4135](https://github.com/meshcore-dev/MeshCore/pull/4135), more regions in one packet.
- [#3904](https://github.com/meshcore-dev/MeshCore/issues/3904), a backbone between regions.
- [meshcore-regions-dev](https://github.com/meshcore-cz/meshcore-regions-dev), corridors across several regions.
- [Switzerland](https://www.meshcore.ch/regions/) was relaying local chats from Munich and Freiburg, so most repeaters there now drop messages without a region.
- Germany is partly moving to SF7, [funkmesh.de](https://funkmesh.de/koordination) lists which communities.

## Idea

Border repeaters that also work as observers and keep a table of routes to other areas. Not tested, requires changes in the firmware.
