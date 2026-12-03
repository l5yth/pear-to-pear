<!-- SPDX-FileCopyrightText: 2026-2027 Afri Blanck (@l5yth) -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

# API gaps

Gaps found while building, beyond the candidates in SPEC S14. Versions are the
locked ones in `docs/GROUND-TRUTH.md`.

### G-1 The parent cannot see its worker exit or crash

- needed: a probe process that writes exactly one record per spawn (AC-3), even when the worker fails.
- exists: `PearRuntime.run()` returns `worker.IPC` only; `exit` is emitted on the `Worker` object, which the caller never receives, so the template's `this.IPC.on('exit', ...)` never fires. An uncaught error in the worker ended the whole process with exit 134 in the WP0 runs.
- source: node_modules/pear-runtime/lib/run/bare.js:3-6 (1.4.0); node_modules/bare-worker/index.js:100 (4.5.3); app.js:34-37 (5f28cc1)

### G-2 The unit of `stream.rtt` is undocumented

- needed: a round-trip time in milliseconds for the record field `rtt_ms`.
- exists: `stream.rtt` reads the `srtt` field of the native `udx_stream_t`; the README entry for `stream.rtt` is a heading without text, and the C source of `udx_stream_t` is not shipped in the package.
- source: node_modules/udx-native/README.md:247; node_modules/udx-native/lib/stream.js:93-95 (1.22.0)

### G-3 dht-rpc documents a `bootstrap` event it never emits

- needed: a reliable hook for "routing table fully bootstrapped".
- exists: the README documents `node.on('bootstrap')`; no `emit('bootstrap')` exists in `index.js` or `lib/`. `fullyBootstrapped()` and the `ready` event are the working hooks (F10).
- source: node_modules/dht-rpc/README.md:159-161 (6.28.0); node_modules/dht-rpc/index.js:239-246

### G-5 The npm `bare` launcher swallows termination signals

- needed: stopping a Bare process started through `node_modules/.bin/bare` (or `npm start`) with `kill <pid>`, as a runner, a test or a service manager does.
- exists: the launcher is a Node script that spawns the platform binary with `suppressSignals: true`; it ignores SIGTERM, SIGINT, SIGHUP, SIGPIPE, SIGUSR1 and SIGUSR2 and forwards none. Only a signal to the whole process group reaches Bare. `require('bare-runtime')()` returns the binary itself.
- source: node_modules/bare-runtime/bin/bare:2-6; node_modules/bare-runtime/lib/spawn.js:31-40, 54 (1.38.0)

### G-4 hyperdht-stats `toString()` prints the address its comment says it omits

- needed: a stats summary that can be shared without the host's public address.
- exists: the comment says the remote address is not included in `toString()`; the next lines print `dht_remote_address`. Supports SPEC S14 candidate 4.
- source: hyperdht-stats@1.11.1 index.js:197-200 (read from the npm tarball, not a dependency)
