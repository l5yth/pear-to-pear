<!-- SPDX-FileCopyrightText: 2026-2027 Afri Blanck (@l5yth) -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

# pear-to-pear

## What this is

A Pear app that measures time to first peer (TTFP) on Hyperswarm. A cold probe joins a Hypercore's discovery topic, and the app records connection success, TTFP, time to first block and time to full sync, together with the path class and NAT class. It covers four scenarios: local testnet, LAN, open WAN, and NAT to NAT.

## Result table

<!-- prettier-ignore-start -->
<!-- BEGIN GENERATED results -->

Outcomes; n counts every trial started.

| Scenario   |   n | Connection success |      Sync success |
| ---------- | --: | -----------------: | ----------------: |
| A-testnet  | 100 |  100.0 % (100/100) | 100.0 % (100/100) |
| B-lan      | 100 |  100.0 % (100/100) | 100.0 % (100/100) |
| C-wan-open | 100 |  100.0 % (100/100) | 100.0 % (100/100) |
| D-nat-nat  |  50 |     50.0 % (25/50) |   100.0 % (25/25) |

Latency in ms; m counts the trials in which the metric exists; p95 is n/a for m < 20.

| Scenario   | Metric           |   m |     p50 |     p95 |     max |
| ---------- | ---------------- | --: | ------: | ------: | ------: |
| A-testnet  | `ttfp_ms`        | 100 |    12.6 |    13.9 |    14.6 |
| A-testnet  | `first_block_ms` | 100 |    31.5 |    40.2 |    50.2 |
| A-testnet  | `sync_ms`        | 100 |    63.5 |    79.2 |   148.7 |
| B-lan      | `ttfp_ms`        | 100 |   426.9 |   517.2 |  1227.1 |
| B-lan      | `first_block_ms` | 100 |    10.5 |    25.7 |    53.0 |
| B-lan      | `sync_ms`        | 100 |    47.9 |    66.6 |   108.5 |
| C-wan-open | `ttfp_ms`        | 100 |   389.1 |   453.8 |   468.0 |
| C-wan-open | `first_block_ms` | 100 |    84.9 |   102.4 |   110.7 |
| C-wan-open | `sync_ms`        | 100 |   461.3 |   529.9 |   664.8 |
| D-nat-nat  | `ttfp_ms`        |  25 | 16321.1 | 21009.2 | 22570.6 |
| D-nat-nat  | `first_block_ms` |  25 |   138.8 |   249.3 |   434.3 |
| D-nat-nat  | `sync_ms`        |  25 |   826.1 |  1114.7 |  1462.0 |

Stage p50 in ms.

| Scenario   |  boot | bootstrap | discover | connect | first_block |  sync |
| ---------- | ----: | --------: | -------: | ------: | ----------: | ----: |
| A-testnet  | 249.0 |      14.0 |      7.2 |     5.4 |        31.5 |  63.5 |
| B-lan      | 246.0 |    2529.1 |    366.3 |    58.7 |        10.5 |  47.9 |
| C-wan-open | 248.0 |    2647.9 |    357.6 |    30.2 |        84.9 | 461.3 |
| D-nat-nat  | 250.0 |    3566.0 |    592.5 | 15813.2 |       138.8 | 826.1 |

Path class of the first topic connection; trials with a connection.

| Scenario   | local | lan | open | punched | unknown |
| ---------- | ----: | --: | ---: | ------: | ------: |
| A-testnet  |   100 |   0 |    0 |       0 |       0 |
| B-lan      |     0 | 100 |    0 |       0 |       0 |
| C-wan-open |     0 |   0 |    0 |       0 |     100 |
| D-nat-nat  |     0 |   0 |    0 |      25 |       0 |

NAT class of the probe; every trial.

| Scenario   | open | consistent | random | unknown |
| ---------- | ---: | ---------: | -----: | ------: |
| A-testnet  |    8 |         92 |      0 |       0 |
| B-lan      |    0 |        100 |      0 |       0 |
| C-wan-open |    0 |        100 |      0 |       0 |
| D-nat-nat  |    0 |          0 |     50 |       0 |

Conditions from `data/<scenario>.meta.json`.

| Scenario   | Date       | Commit  | Planned n | Probe uplink          | Seeder site               | Seeder NAT |
| ---------- | ---------- | ------- | --------: | --------------------- | ------------------------- | ---------- |
| A-testnet  | 2026-12-03 | c004718 |       100 | loopback              | same host                 | testnet    |
| B-lan      | 2026-12-03 | 2870953 |       100 | residential fibre, DE | second host, same LAN     | consistent |
| C-wan-open | 2026-12-03 | c004718 |       100 | residential fibre, DE | datacenter, DE            | open       |
| D-nat-nat  | 2026-12-03 | 5711305 |        50 | phone hotspot, DE     | other host, different LAN | consistent |

<!-- END GENERATED results -->
<!-- prettier-ignore-end -->

## Stage chart

<!-- prettier-ignore-start -->
<!-- BEGIN GENERATED chart -->

![Pipeline p50 from join per scenario in ms](docs/stages.svg)

Stacked from join: p50 of discover, connect and first_block, then p50 of sync minus first_block per trial (block to sync). boot and bootstrap are in the stage table.

<!-- END GENERATED chart -->
<!-- prettier-ignore-end -->

## Definition of TTFP

- `ttfp_ms = conn - join`, on the monotonic clock of the probe process (`bare-hrtime`, ns).
- `join`: `swarm.join(topic, { client: true, server: false })` has returned, in the same tick as `new Hyperswarm()`; topic `Hypercore.discoveryKey(key)`.
- `conn`: the `connection` event whose remote key equals the remote key of the first `peer-add` on the measured core.
- Stages: `boot = entry - spawn` (wall clock), `bootstrap = dht - swarm`, `discover = seen - join`, `connect = conn - seen`, `first_block = block - conn`, `sync = sync - conn`; `seen` is the first `update` with a known peer.
- Success: connection success = trials with `conn` / trials started; sync success = `ok` trials / trials with `conn`; `conn` within 30 s of `join`, full sync of 256 blocks of 4096 bytes within 30 s of `conn`.
- Cold trial: new process, empty storage, random key pair, `--no-updates`, one topic, one trial per process, 1 s pause; n counts every trial started; percentiles by nearest rank; p95 `n/a` below 20 values.

## Reproduce

```sh
git clone https://github.com/l5yth/pear-to-pear && cd pear-to-pear
npm ci
npm run bench:testnet
```

Tests run on Linux (D31).

## Measure against the public seeder

```sh
npx pear-install pear://brc71wpo4qc3k8baoxxqyzxpu5jjgyey5xukfpfyjgnr8azfe8sy
pear-to-pear --role probe --target c8420f09ad11e05f413cde808bbf8f837813bce47612a27cd900bce8a2c5b35d --storage "$(mktemp -d)" --no-updates
```

The public seeder runs until 2027-01-02 (D10).

## Findings

On the DHT, finding a peer is the most costly factor time-wise. Excluding NAT to random connections (D), around 90% of TTFP is DHT lookups and the rest is the connection.

On a cold boot, the first peer arrives long before the DHT is fully loaded. Full DHT bootstrap takes ~2.6 seconds at P50.

Same LAN is not faster to first peer because discovery still goes through the public DHT. LAN only helps after connection with latency and bandwidth, specifically time to first block.

A random NAT against a consistent NAT is a hard path. Only 25 out of 50 trials connected within 30 seconds (P50 16.3s, 0 of 50 in 10s). DHT discovery worked; the punching didn't.

## Proposed reliability targets

| Path                 | Connection success | TTFP p50 / p95 | Measured              |
| -------------------- | ------------------ | -------------- | --------------------- |
| any to open          | ≥ 99.9% in 5 s     | 500 ms / 1 s   | 100/100, 389 / 454 ms |
| same LAN             | ≥ 99.9% in 5 s     | 500 ms / 1 s   | 100/100, 427 / 517 ms |
| random to consistent | ≥ 70% in 10 s      | 5 s / 10 s     | 25/50, 16.3 / 21.0 s  |

## Limits and the next experiment

Limits:

- one day only
- one site per role only
- one carrier only
- one geolocation only (Germany)
- no relay was configured, so failed punches stay failures

Candidates for future experiments:

- NAT matrix (every probe and seeder NAT pair: consistent, random, open)
- two carriers/geolocations
- trace hooks in hyperdht's connect path to split connections into measurable punch rounds (see below)

## What I would change in P2P Core in 90 days

I would not touch the protocol in 90 days. I do not understand it well enough yet. 1) I would work on instrumentation: hyperdht's connect path emits no events and the client relay path counts none - we could add trace hooks there. 2) a harness that runs continuously and reports connection success, time to first peer, time to first block and sync latency per NAT pair. 3) a public benchmark page for Pear with reliability targets per NAT class, using libp2p's measured ~70% hole-punch success as the outside reference.

## Built with AI tools

### Ledger counts

Counts from [MODEL-ERRORS.md](MODEL-ERRORS.md).

<!-- prettier-ignore-start -->
<!-- BEGIN GENERATED ledger -->

| Entries | Predicted | Unpredicted | cost_min total |
| ------: | --------: | ----------: | -------------: |
|      45 |         4 |          41 |            228 |

| Class   | Entries |
| ------- | ------: |
| E-API   |       2 |
| E-FACT  |       7 |
| E-SPEC  |      12 |
| E-MEAS  |       8 |
| E-TEST  |       9 |
| E-SCOPE |       0 |
| E-PROC  |       7 |

| Caught by              | Entries |
| ---------------------- | ------: |
| reviewer               |      19 |
| source-read            |       9 |
| sanity                 |       6 |
| test                   |       4 |
| runtime                |       3 |
| human-read             |       2 |
| doc-check, source-read |       1 |
| human-read, sanity     |       1 |

<!-- END GENERATED ledger -->
<!-- prettier-ignore-end -->

### One error in detail

Three of the four network scenarios needed a rerun because of their setup.
(E-027, E-037, and E-045).

Entry: E-045

- The agent was warned that moving the machine off the home network will still retain the LAN peer within one hop as they share the same metal.
- The agent ran the scenario D anyway. As supervisor, I had to intervene and redo the network setup (moving the LAN peer to a different metal).
- The misconfigured scenario D only tested "connected" with full success rate.
- The fixed scenario D on another LAN: 25/50, all punched.

Prevention:

- path classes are named explicitly in scenario needs
- topology warnings from an engineer gets a smoke trial before running scenario

## Time log

<!-- prettier-ignore-start -->
<!-- BEGIN GENERATED timelog -->

| Gate            | Time (UTC)           |    T+ |
| --------------- | -------------------- | ----: |
| G0 Kickoff      | 2026-12-03T08:36:47Z |  0:18 |
| G1 Ground truth | 2026-12-03T10:31:35Z |  2:13 |
| G2 Floor        | 2026-12-03T11:46:23Z |  3:28 |
| G3 Data         | 2026-12-03T16:27:00Z |  8:09 |
| G4 Ship         | 2026-12-03T18:21:57Z | 10:04 |
| G5 Publish      | 2026-12-03T19:18:00Z | 11:00 |

- T0: 2026-12-03T08:17:50Z
- Break (D21): 60 min; every later gate deadline and the hard stop moved by +60 min
- Break (D27): 96 min; every later gate deadline and the hard stop moved by +96 min
- Break (D29): 56 min; every later gate deadline and the hard stop moved by +56 min
- Build time: 7:28 (G5 Publish at T+11:00, minus 212 min of breaks)

<!-- END GENERATED timelog -->
<!-- prettier-ignore-end -->

- Deviation from S9 (D22): G2 passed at 11:46:23Z, after its hard deadline of 11:27:50Z; nothing was cut.
- Overrun (D28, D35): the human extended the hard stop by 96 min; with the three breaks it is 18:26:00Z instead of 16:49:50Z. WP6 and G5 ran past it.
- Cut (S9): scenario E and the bench role.

Planning before T0: 1 h 24 min, 2026-12-02 17:43Z to 19:07Z (18:43 to 20:07 CET).

## Licence

- Copyright 2026-2027 Afri Blanck (@l5yth), Apache-2.0: [LICENSE](LICENSE).
- Notices: [NOTICE](NOTICE).
- Template: [hello-pear-bare](https://github.com/holepunchto/hello-pear-bare) by Holepunch Inc, commit `5f28cc1`, Apache-2.0.
