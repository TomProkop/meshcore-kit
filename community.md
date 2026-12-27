# Czech MeshCore community

As of 2026-12-25. Sources: [wiki](https://meshcore.cz), [Telegram](https://t.me/meshcore_cz), GitHub.

## Projects

| Project | What it is |
|---|---|
| [mesh-cz/MeshCore-Czech](https://github.com/mesh-cz/MeshCore-Czech) | repeater firmware with health reports and flood protection, replaced MeshCore-WaMi |
| [mesh-cz/LDFU](https://github.com/mesh-cz/LDFU) | firmware updates over LoRa |
| [TeTeHacko/MeshCore-TTH](https://github.com/TeTeHacko/MeshCore-TTH) | firmware fork: antispam, OTA, power saving |
| [recrof/meshcore-forwarder](https://github.com/recrof/meshcore-forwarder) | bridge between two radio settings, see [transit](transit/README.md#projects-and-proposals) |
| [recrof/drone_meshcore_updater](https://github.com/recrof/drone_meshcore_updater) | flashes repeaters from a drone |
| [meshcore-cz/meshcore-go](https://github.com/meshcore-cz/meshcore-go), [meshpkt](https://github.com/meshcore-cz/meshpkt) | Go toolkit and packet codec |
| [meshcore-cz/hopback](https://github.com/meshcore-cz/hopback) | tests whether a node is reachable in both directions |
| [meshcore-cz/meshcore-regions-dev](https://github.com/meshcore-cz/meshcore-regions-dev) | experiment, see [transit](transit/README.md#projects-and-proposals) |
| [sesivany/meshy](https://codeberg.org/sesivany/meshy) | client for Linux, ported to macOS, Windows and Android |
| [kybl/meshcore-signal-tester](https://github.com/kybl/meshcore-signal-tester) | signal testing on web and Android |
| [Mattes22/MeshCoreServicer](https://github.com/Mattes22/MeshCoreServicer) | desktop repeater management |
| [analyzer.meshcore.cz](https://analyzer.meshcore.cz) | packets, nodes and map, fed by observers over MQTT |

## Agreed

- [Radio](https://meshcore.cz/reference:radio): 869.432 MHz, 62.5 kHz, SF7, CR5, 2-byte paths.
- [Regions](https://meshcore.cz/reference:regiony): `cz`, `cz-xxx` per region, `cs` for traffic to Slovakia. Unscoped floods stay allowed.
- [Bridge to Slovakia](https://meshcore.cz/reference:kanaly) passes selected packets only. In June 2026 somebody joined the networks completely, the community found it unsustainable.
- [Whoever does the work decides](https://meshcore.cz/komunita:proof_of_work).

## Not agreed

- Node names. The wiki [says](https://meshcore.cz/reference:radio) "whatever you like" and suggests `something.meshcore.cz`. Slovakia offered its [scheme](https://t.me/meshcore_cz/28394) in January 2026, a [DNS-like one](https://t.me/meshcore_cz/2871/51328) came up in March. Neither was adopted.
- Connection to other countries. One [objection](https://t.me/meshcore_cz/78224) is capacity: floods would carry messages from a large part of Europe.
