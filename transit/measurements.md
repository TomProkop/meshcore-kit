# Measurements

From 40,000 packets and 1.23 million receptions by 56 observers in Czechia, 20 to 27 December 2026. Calculated by [measure.py](scripts/measure.py) and [network.py](scripts/network.py), complete tables are in [results](results).

The numbers are optimistic. A packet that no observer heard is missing, and observers tend to have good sites.

## Hops

Repeaters on the shortest path to an observer, by distance from the first repeater ([table](results/hops-by-distance.csv)):

| Distance | Median | 90 % within |
|---|---|---|
| 50–100 km | 5 | 13 |
| 150–200 km | 8 | 16 |
| 250–300 km | 10 | 17 |
| 350–400 km | 12 | 19 |
| 400–450 km | 12 | 21 |

One hop is 26 km in the median, a quarter of them are over 46 km and a tenth over 84 km ([table](results/link-lengths.csv)).

## Reception of floods

| Distance from the first repeater | Observers that got the message |
|---|---|
| 0–100 km | 81–82 % |
| 100–300 km | 71–78 % |
| 300–450 km | 55–78 % |

A flood arrives in many copies over different paths. This says nothing about a direct message, which has one path.

## Reliability of one hop

How often an observer hears a repeater that is known to have transmitted, because another observer heard it. 211 links ([table](results/link-reliability.csv)):

| Median SNR | Links | Received (median link) |
|---|---|---|
| below −8 dB | 28 | 2 % |
| −8 to −4 dB | 50 | 13 % |
| −4 to 0 dB | 37 | 20 % |
| 0 to 5 dB | 37 | 58 % |
| above 5 dB | 59 | 94 % |

These are floods, where many repeaters transmit at almost the same time. A direct message meets fewer collisions, so its hops may do better.

If every hop had the same chance and hops were independent, 90 % for a hop would be 35 % for ten hops and 12 % for twenty, 95 % would be 60 % and 36 %. It is an illustration, not a measurement.

## Load

- The Czech network sends about 890 packets an hour, 410 of them floods.
- One channel message is forwarded by at least 101 repeaters ([table](results/load.csv)). At one place it takes 0.5 s of the channel in the median and 1.5 s at most, 1.4 and 3.9 copies ([table](results/channel-message-at-observer.csv)). A direct message with a known path takes one transmission per hop.
- A repeater that forwards every flood transmits 3.5 % of the time. The busiest observers report 2.7 to 3.5 %.
- Observers receive 3.6 % of the time in the median and 16.7 % at most ([table](results/channel.csv)).
- The limit at 869.40–869.65 MHz is 10 % (ETSI EN 300 220-2). The firmware allows 50 % by default.

The same if every flood reached every repeater of more countries, with as many messages per repeater as in Czechia. It is an estimate, the traffic abroad was not measured:

| Area | Repeaters | Transmitting at SF7 CR5 |
|---|---|---|
| CZ | 928 | 3.5 % |
| CZ, SK, AT | 2,121 | 8 % |
| CZ, AT, DE | 9,856 | 37 % |
| CZ, SK, AT, DE, PL | 13,075 | 49 % |

At SF8 CR8 it takes about 2.5 times as long ([table](results/airtime.csv)).

## What one node can learn

Every flood lists the repeaters it has passed, so a node that hears one neighbour learns about links far away. Compared with all observers together, one observer knows ([table](results/one-observer.csv)):

| | Median | Worst tenth |
|---|---|---|
| Repeaters | 97 % | 91 % or less |
| Often used links | 80 % | 65 % or less |
| The same after 2 days | 52 % | 11 % or less |
| The same from adverts only | 18 % | 10 % or less |

The two best observers together know 91 % of the links, five know 95 % ([table](results/more-observers.csv)). The data are a sample of the traffic, a real node learns faster.

## Losing repeaters

The share of remaining repeaters that stay connected, over links often used in both directions, 364 repeaters ([table](results/failures.csv)):

| Lost | Connected | Hops, median | 90 % within |
|---|---|---|---|
| nothing | 100 % | 4 | 6 |
| 5 busiest | 99 % | 5 | 8 |
| 20 busiest | 94 % | 7 | 14 |
| 50 busiest | 77 % | 7 | 15 |
| 100 busiest | 48 % | 5 | 8 |
| 100 random | 90 %, at worst 59 % | | |
| all within 40 km of Prague | 98 % | 4 | 7 |
| all within 40 km of Brno | 100 % | 4 | 6 |

One repeater cuts off at most 4 others. It shows only whether a way exists, not how reliable it is. The 20 repeaters that forward the most do 17 % of all forwarding, 100 do 66 % ([table](results/busiest.csv)).

## Where packets get lost

Reception over the same links at the start of a flood and later, when more repeaters transmit at once ([table](results/reception-by-place.csv)):

| Median SNR | First repeater | Third or fourth |
|---|---|---|
| −8 to 0 dB | 33 % | 31 % |
| 0 to 5 dB | 54 % | 52 % |
| above 5 dB | 87 % | 87 % |

The strength of the signal matters, the place in the flood hardly does. It is indirect evidence, collisions are not visible in the data.

## Not known

- How many direct messages arrive, for any number of hops.
- How long a path stays usable and which links the paths use.
- Anything about Austria, Slovenia and most of Germany, no observer with a known position is there.
- Other times of the year.
