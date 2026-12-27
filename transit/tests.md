# Tests

## 1. Direct messages between Czechia and Slovakia

Shows whether direct messages work over many hops and a bridge. It needs one person on each side and no new hardware.

1. Choose two pairs of nodes, one about 5 hops apart and the other 12 or more.
2. Send 100 messages each way over several days, at least 2 minutes apart. Number them.
3. Write down every message on both sides:

| Column | Value |
|---|---|
| `number` | number of the message |
| `sent` | time in UTC |
| `from`, `to` | `CZ` or `SK` |
| `hops` | hops in the path, empty for a flood |
| `attempts` | how many times the application sent it |
| `arrived` | the recipient has it, `1` or `0` |
| `confirmed` | the sender got a confirmation, `1` or `0` |

At 12 and more hops, direct messages are usable if at least 80 % arrive and 60 % are confirmed. Below 50 % arrived they are not, and per-hop retries have to come first.

## 2. Site of a bridge

Shows whether a site hears both networks. It needs one node that only listens.

1. Leave the node at the site for a week, half of it on the setting of one country and half on the other.
2. Save the SNR of every repeater it hears directly.

The site is suitable if it hears at least one repeater on each side with a median SNR above 0 dB, better above 5 dB (see [reliability](measurements.md#reliability-of-one-hop)).

A bridge between Czechia and Austria or Germany makes sense after both tests and an agreement with operators on the other side.
