# Design

Notes for a tool that would plan and improve routes between countries. As of 2026-12-27, nothing here is tested.

## Principles

- Messages go over radio only. The internet can help with measuring, the network must not need it.
- Nobody controls the network. Every node decides by what it hears.
- Everything below only improves normal operation. When it is off or a part of the network is down, messages get through at least as well as today. Flooding stays as the fallback.
- A role of a repeater is a setting, not a permission. Anybody can build another one.

## Ideas

In the order in which they seem to help:

1. Retry at each hop. With 90 % for a hop, 4 % of messages get over 30 hops at the first attempt, with three attempts at each hop it is 97 % (if losses are independent).
2. Known paths instead of floods. A node can [learn most of the links](measurements.md#what-one-node-can-learn) by listening to the paths in floods. It tries a path it has put together and floods only if that fails. The radio passes everything it hears to the connected phone, so an application could do it without new hardware. 59 % of the air time of floods goes to messages for one recipient, that is the most it could save.
3. Forwarding only when needed. A repeater waits, and does not forward a flood that its neighbours have already forwarded. A repeater on a hill can hear a neighbour that a companion in the valley cannot, so one copy is not enough to decide.
4. Listening before transmitting, `set cad on`.
5. Routing by regions. A message carries the target region and a path only to the next border, where a repeater knows the way further. It removes the limit of 32 hops. The confirmation has to find the way back too.
6. Holding a message at a border until the next part of the way works.
7. Time slots, only between backbone repeaters that have their own frequency. Elsewhere the other repeaters would transmit into them, and [the data](measurements.md#where-packets-get-lost) do not show that transmitting at the same time is what loses packets.

## Roles of repeaters

| | Access | Backbone | Border |
|---|---|---|---|
| Purpose | covers a place without signal | links regions | links two networks |
| Forwards | always | always | messages for a shared region and direct ones |
| Waits before forwarding | longer | shorter | |

- The recipient uses the path of the first copy it gets. Backbone repeaters with a shorter `txdelay` should therefore appear in paths more often, without any change in the firmware.
- An access repeater cannot have `set repeat off`, its companions would lose the network. A low hop limit cuts off messages coming to them from far away.
- A backbone needs two independent ways and its repeaters have to stay on the common frequency too.
- Do not publish a list of repeaters that the network cannot lose.

## Open questions

- Does a path put together from the last few days still work in the next ones?
- Where is a companion that moves? Its last known repeater has to come from somewhere.
- Does a link work in the other direction? For 13 % of often used links the other direction was never seen.
- How does a repeater learn where a message belongs? A direct message shows only one byte of its recipient, so the region has to be added.
