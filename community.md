# Czech MeshCore community

As of 2026-12-25. Sources: [wiki](https://meshcore.cz), [Telegram](https://t.me/meshcore_cz), GitHub.

## Who builds what

| Project | What it is |
|---|---|
| [mesh-cz/MeshCore-Czech](https://github.com/mesh-cz/MeshCore-Czech) | repeater firmware with health reports and flood protection, replaced MeshCore-WaMi |
| [mesh-cz/LDFU](https://github.com/mesh-cz/LDFU) | signed firmware updates over LoRa |
| [TeTeHacko/MeshCore-TTH](https://github.com/TeTeHacko/MeshCore-TTH) | firmware fork: antispam, OTA, power saving |
| [recrof/meshcore-forwarder](https://github.com/recrof/meshcore-forwarder) | bridge between two radio settings, links CZ and SK |
| [recrof/drone_meshcore_updater](https://github.com/recrof/drone_meshcore_updater) | flashes repeaters from a drone |
| [meshcore-cz/meshcore-go](https://github.com/meshcore-cz/meshcore-go), [meshpkt](https://github.com/meshcore-cz/meshpkt) | Go toolkit and packet codec |
| [meshcore-cz/hopback](https://github.com/meshcore-cz/hopback) | tests whether you can reach a node and it can reach you |
| [meshcore-cz/meshcore-regions-dev](https://github.com/meshcore-cz/meshcore-regions-dev) | corridors across several regions, an experiment |
| [sesivany/meshy](https://codeberg.org/sesivany/meshy) | client for Linux, ported to macOS, Windows and Android |
| [kybl/meshcore-signal-tester](https://github.com/kybl/meshcore-signal-tester) | signal testing on web and Android |
| [Mattes22/MeshCoreServicer](https://github.com/Mattes22/MeshCoreServicer) | desktop repeater management |
| [analyzer.meshcore.cz](https://analyzer.meshcore.cz) | packets, nodes and map, fed by observers over MQTT |

## Agreed

- [Radio](https://meshcore.cz/reference:radio): 869.432 MHz, 62.5 kHz, SF7, CR5, 2-byte paths.
- [Regions](https://meshcore.cz/reference:regiony): `cz`, `cz-xxx` per region, `cs` for traffic to Slovakia. Unscoped floods stay allowed.
- [Bridge to Slovakia](https://meshcore.cz/reference:kanaly) passes selected packets only. Joining the networks completely was tried in June 2026 and did not last.
- [Whoever does the work decides](https://meshcore.cz/komunita:proof_of_work). Working things get adopted, proposals rarely do.

## Not agreed

- Node names. The wiki says "whatever you like" and suggests `something.meshcore.cz`. Slovakia offered its [scheme](https://t.me/meshcore_cz/28394) in January 2026, a [DNS-like one](https://t.me/meshcore_cz/2871/51328) came up in March. Neither caught on: names double as wiki links and nobody wants to be told to rename.
- Whether to connect to other countries at all. The [main objection](https://t.me/meshcore_cz/78224) is capacity: floods would carry strangers' conversations across half of Europe.
