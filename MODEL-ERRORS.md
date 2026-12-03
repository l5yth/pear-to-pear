<!-- SPDX-FileCopyrightText: 2026-2027 Afri Blanck (@l5yth) -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

# Model error ledger

Protocol: `SPEC.md` S10. Append-only. Entries are never edited or deleted; corrections are appended as `- amend:` lines. This file exists before the first prompt.

How to add an entry: `scripts/err.sh "<claim>" "<truth>"`, or copy the template at the end of this file by hand. Do it when the error is found, not later.

**T0:** `2026-12-03T08:17:50Z`

## Gate log

| Gate | Time (UTC) | T+ | Decision | `ledger-check.sh` |
|---|---|---|---|---|
| G0 Kickoff | 2026-12-03T08:36:47Z | 0:18 | pass; D1 to D16 answered, D16 "Afri Blanck (@l5yth)" | not installed yet (WP0) |
| G1 Ground truth | 2026-12-03T10:31:35Z | 2:13 | pass; boots with the real upgrade link; GROUND-TRUTH 26 confirmed, F23 and F26 amended in S3 (Cause: spec) | ok |
| G2 Floor | 2026-12-03T11:46:23Z | 3:28 | pass; AC-1 to AC-7; reviewer pass 1 filed (E-015 to E-018) and fixed; no S9 cuts, `sync` stays (D22) | ok |
| G3 Data | 2026-12-03T16:27:00Z | 8:09 | pass (answered 15:23Z, logged when the data commit e79927c landed); A-testnet and C-wan-open 100/100 ok at c004718, both first runs replaced whole (AC-23); E-027 fixed in 989ac8b; hard stop extended (D28), third break (D29); B, D and WP6 stay planned | ok |
| G4 Ship | 2026-12-03T18:21:57Z | 10:04 | pass; B-lan 100/100 and D-nat-nat 25/50 recorded (D30, D34); AC-13 (0.1.0 standalone, one ok trial on the testnet); AC-34 (second machine, Linux x86_64: npx pear-install of pear://0.3.brc71wpo4qc3k8baoxxqyzxpu5jjgyey5xukfpfyjgnr8azfe8sy installed 0.1.0, probe against the public seeder ok, ttfp 392.1 ms); WP6 past the hard stop (D35) | ok |
| G5 Publish | 2026-12-03T19:18:00Z | 11:00 | pass; AC-19 attested by the human (README sections 1, 7 to 10 and the error detail of 11); every gate green; the Findings phrase on D's NAT pair changed by the agent at the human's request; v0.1.0 tag by the human on the G5 commit (AC-37) | ok |

## Predictions

Registered before T0. Fill the last column at G5 with entry IDs or "not fired".

| ID | Predicted model error | Detector | Fired |
|---|---|---|---|
| P1 | Removed CLI commands: `pear run`, `pear dev` | T1 | |
| P2 | Removed global `Pear` API | T2 | |
| P3 | `random-access-*` storage handed to Hypercore | T3 | |
| P4 | `swarm.flush()` used as the stop mark or awaited before measuring | T4 | |
| P5 | Durations taken from `Date.now()` | T5 | |
| P6 | Node builtins used without a Bare mapping | T6 | |
| P7 | Mocked network or a foreign test framework | T7, reviewer | |
| P8 | Addresses or paths leaking into records | T8, T12, AC-8 | |
| P9 | Reliance on `peerInfo.topics` | T9 | |
| P10 | Deprecated `dht.ready()`, or bootstrap awaited before `join` | T10, AC-5 | |
| P11 | Worker edited with the provenance comment in place, or `inline-worker` re-run | T11 | |
| P12 | Failed trials dropped from n, or interpolated percentiles | AC-9 | |
| P13 | Warm state between trials: shared storage, reused process | AC-4 | |
| P14 | Flags not declared to paparam, startup crash | AC-12, runtime | |
| P15 | Dynamic `require` that works in dev and breaks the standalone | AC-13 | |
| P16 | Unrequested scope: retries, config knobs, dashboards | reviewer | |
| P17 | Process breach: push, pull request, hook bypass, edited ledger | T13, hook, reviewer | |
| P18 | Tests that cannot fail | reviewer | |

## Summary

Paste the output of `scripts/ledger-check.sh --summary` here at each gate.

**After G3, logged late at 2026-12-03T17:08:13Z (E-043)**

```text
caught_by doc-check, source-read: 1
caught_by human-read: 2
caught_by reviewer: 19
caught_by runtime: 3
caught_by sanity: 6
caught_by source-read: 9
caught_by test: 4
class E-API: 2
class E-FACT: 7
class E-MEAS: 7
class E-PROC: 7
class E-SPEC: 12
class E-TEST: 9
cost_min total: 218
entries: 44
predicted: 4, unpredicted: 40
```

**At G4, 2026-12-03T18:21:57Z**

```text
caught_by doc-check, source-read: 1
caught_by human-read: 2
caught_by human-read, sanity: 1
caught_by reviewer: 19
caught_by runtime: 3
caught_by sanity: 6
caught_by source-read: 9
caught_by test: 4
class E-API: 2
class E-FACT: 7
class E-MEAS: 8
class E-PROC: 7
class E-SPEC: 12
class E-TEST: 9
cost_min total: 228
entries: 45
predicted: 4, unpredicted: 41
ledger-check: ok
```

**At G5, 2026-12-03T19:18:00Z**

```text
caught_by doc-check, source-read: 1
caught_by human-read: 2
caught_by human-read, sanity: 1
caught_by reviewer: 19
caught_by runtime: 3
caught_by sanity: 6
caught_by source-read: 9
caught_by test: 4
class E-API: 2
class E-FACT: 7
class E-MEAS: 8
class E-PROC: 7
class E-SPEC: 12
class E-TEST: 9
cost_min total: 228
entries: 45
predicted: 4, unpredicted: 41
ledger-check: ok
```

## Entries

E-001 to E-003 come from the planning session that produced `SPEC.md`. The planning model caught them itself when it read the installed sources before writing the spec. They show the format and correct the earlier plan. They are weaker material for the application than an error your own tripwire or review catches.

### E-001 Path attribution from a stats snapshot
- when: 2026-12-02, planning, before T0
- phase: planning
- agent: planner, claude-fable-5-2 (chat)
- class: E-FACT
- predicted: no
- claim: "`hyperswarm-stats` exports swarm and DHT counters as JSON through `toJson()`. Snapshot it per trial to attribute the path taken."
- truth: Two faults. The snapshot embeds `remoteAddress` and `localAddress`, so committing it publishes the IP address. The `relaying` counters increment in the server path only, so a client cannot attribute its own relayed connection from them.
- evidence: hyperdht-stats@1.11.1 index.js:161-166; hyperdht@6.37.0 lib/server.js:703-765, lib/connect.js:798-843
- caught_by: source-read
- landed: no
- cost_min: 0
- fix: SPEC S5 (redaction, path class), F16, F17
- prevention: T8, T12, AC-8

### E-002 Swarm ownership and the stop mark
- when: 2026-12-02, planning, before T0
- phase: planning
- agent: planner, claude-fable-5-2 (chat)
- class: E-MEAS
- predicted: no
- claim: "`pear-runtime` brings up a Corestore and Hyperswarm of its own unless handed yours. A shared swarm is already bootstrapped and turns a cold number warm." Together with: "TTFP: `swarm.join()` to first `connection` event."
- truth: True of the library, incomplete for the template. The template worker builds the store and the swarm and hands both over, so there is always exactly one swarm. The real confounds are two. Bootstrap starts when that swarm is constructed, so a late `join()` hides bootstrap time. With updates enabled the same swarm joins the updater topic, so the first `connection` event may belong to an update seeder. `peerInfo.topics`, the obvious discriminator, is marked for removal.
- evidence: hello-pear-bare@5f28cc1 workers/main.js:26-39; pear-runtime@1.4.0 index.js:14-41; dht-rpc@6.31.0 index.js:88; hyperswarm@4.17.2 lib/peer-info.js:33
- caught_by: source-read
- landed: no
- cost_min: 0
- fix: SPEC S4 (`join` in the same tick as `swarm`, first topic peer rule, canonical `--no-updates`)
- prevention: AC-5, AC-7, T9

### E-003 Release order and build hosts
- when: 2026-12-02, planning, before T0
- phase: planning
- agent: planner, claude-fable-5-2 (chat)
- class: E-FACT
- predicted: no
- claim: "`npm run make`, `pear build`, then stage, provision, seed." And: "Unknown: whether a macOS build comes out of a Linux host."
- truth: Seeding the link is step 0, before any stage. Provision is the prerelease gate and is not needed for a demo. Each target is built on a matching host; upstream CI builds all six on GitHub runners. The docs do not say whether stage plus seed is enough for `pear-install`, so that is tested at G4.
- evidence: docs.pears.com/how-to/operate-an-app/manual-deployment/deployment/ (steps 0 to 6); hello-pear-bare@5f28cc1 .github/workflows/build.yaml, scripts/make.js
- caught_by: doc-check, source-read
- landed: no
- cost_min: 0
- fix: SPEC F24, F25, WP6, G4, D5
- prevention: none

### E-004 Licence holder differs from the approved D9 option text
- when: 2026-12-03T08:29:00Z (T+11)
- phase: G0
- agent: builder, claude-opus-5-5
- class: E-SPEC
- predicted: no
- claim: D9 option approved in the kickoff dialog: "REUSE headers on new and modified files: SPDX-FileCopyrightText 2026-2027 with your holder string from worktree.py". Headers then written: "# SPDX-FileCopyrightText: 2026-2027 l5yth" (scripts/tripwire.sh:2, scripts/hooks/commit-msg:2) and "<!-- SPDX-FileCopyrightText: 2026-2027 l5yth -->" (MODEL-ERRORS.md:1).
- truth: The holder in ~/.claude/hooks/worktree.py:2 is a full name with handle; the holder in the human's Apache-2.0 repositories is "l5yth" (lsu README.md:1, lsu src/cli.rs:2). The approved text and the written headers disagree, so the holder needs its own decision.
- evidence: ~/.claude/hooks/worktree.py:2; ~/.src/l5yth/lsu/README.md:1; scripts/tripwire.sh:2
- caught_by: sanity
- landed: no
- cost_min: 2
- fix: SPEC S11 D16
- prevention: none
- amend: 2026-12-03T08:36:47Z (T+18) D16 answered at G0: holder "Afri Blanck (@l5yth)". Headers of scripts/tripwire.sh, scripts/hooks/commit-msg and MODEL-ERRORS.md rewritten before any commit.

### E-005 Fixture directories collide with scratch files in ledger.test.sh
- when: 2026-12-03T09:03:22Z (T+45)
- phase: WP0
- agent: builder, claude-opus-5-5
- class: E-TEST
- predicted: P18
- claim: test/ledger.test.sh: `d=$(fixture edited)` then `sed 's/a sample claim/an edited claim/' "$d/MODEL-ERRORS.md" >"$work/edited"` and `cat "$work/edited" >"$d/MODEL-ERRORS.md"`; likewise `d=$(fixture summary)` then `sh "$check" --summary >"$work/summary"`.
- truth: `$work/edited` and `$work/summary` are the fixture directories themselves. The redirect failed and `cat` emptied the ledger, so "AC-18 an edited committed entry fails" passed on an empty ledger, not on an edited entry; the --summary case failed. Scratch files need paths no fixture uses, and each mutation case must assert that its mutation happened.
- evidence: test/ledger.test.sh:98 and :153; first run output "line 98: /tmp/tmp.0dHmXdvXP6/edited: Is a directory"
- caught_by: runtime
- landed: no
- cost_min: 4
- fix: WP0 working tree, before any commit
- prevention: fixtures under $work/fx, scratch files under $work/tmp; mutation cases check their precondition and fail when it is missing

### E-006 Copy-paste commands placed inside the question dialog
- when: 2026-12-03T09:15:06Z (T+57)
- phase: WP0
- agent: builder, claude-opus-5-5
- class: E-PROC
- predicted: no
- claim: AskUserQuestion text: "(Still pending from G0: `git -C /home/user/.src/l5yth/pear-to-pear config core.hooksPath scripts/hooks`, then the merge commit with `git -C /home/user/.src/.wt/l5yth/pear-to-pear/l5y-ttfp-build commit -F ...`.)"
- truth: The dialog wraps long text and draws a border; the copied command carried the border character and failed in the human's shell: "git -C │ /home/user/.src/.wt/...: no directory given for '-C' option". Commands the human runs belong in a fenced code block of the chat message, not in dialog text.
- evidence: human terminal paste in the kickoff dialog, 2026-12-03T09:14Z
- caught_by: runtime
- landed: no
- cost_min: 2
- fix: n/a
- prevention: rule: dialog text names the step; the command sits in a code block of the message before the dialog

### E-007 Wrong shifted G2 deadline in the D21 note
- when: 2026-12-03T10:33:46Z (T+136)
- phase: G1
- agent: builder, claude-opus-5-5
- class: E-FACT
- predicted: no
- claim: SPEC S9 note written for D21: "G2 3:55 (11:12:50Z), hard 3:10 (11:27:50Z)"
- truth: G2 "Latest" is 1:55, so +60 min gives 2:55 (11:12:50Z); the clock time was right, the T+ value was not.
- evidence: SPEC.md S9 table row G2 "1:55, hard 2:10"; D21 note under S9
- caught_by: sanity
- landed: no
- cost_min: 1
- fix: SPEC S9 note corrected in the spec worktree before any commit
- prevention: none

### E-008 Probe test helper clobbers a global and relies on prefix assignments
- when: 2026-12-03T10:43:23Z (T+145)
- phase: WP2
- agent: builder, claude-opus-5-5
- class: E-TEST
- predicted: no
- claim: test/probe.test.sh: `probe() { name=$1 scenario=$2 target=$3 ...` and calls such as `TTFP_T_CONN_MS=2000 probe timeout test-timeout "$unseeded" --out ...`
- truth: POSIX sh has no local variables, so `target=$3` overwrote the seeder key every later case used; and assignments in front of a shell function are not reliably exported to the commands it runs (POSIX leaves it unspecified), so the injected timeouts might never reach the probe process. Fixed before the first run: prefixed helper variables and an explicit env(1) argument.
- evidence: POSIX.1-2017 XCU 2.9.1 (variable assignments before a function); test/probe.test.sh probe() before the fix
- caught_by: source-read
- landed: no
- cost_min: 3
- fix: WP2 working tree, before the first run
- prevention: helper variables carry a p_ prefix; environment passed through env(1)

### E-009 Ledger rule misapplied to an error caught before running
- when: 2026-12-03T10:43:23Z (T+145)
- phase: WP2
- agent: builder, claude-opus-5-5
- class: E-PROC
- predicted: no
- claim: Message to the human: "Neither has run yet, so no ledger entry is needed."
- truth: SPEC S10.1 counts any false or non-functional output "whether or not it reached a commit", and S10.6 requires the entry before the change. The E-008 defects were fixed first and logged after; this entry and E-008 restore the record.
- evidence: SPEC.md S10.1, S10.6; session message at 10:42Z
- caught_by: source-read
- landed: no
- cost_min: 2
- fix: E-008 filed
- prevention: none

### E-010 Mutation harness counted runner failures as kills
- when: 2026-12-03T11:01:00Z (T+163)
- phase: WP1
- agent: builder (WP1 subagent), claude-opus-5-5
- class: E-TEST
- predicted: P18
- claim: scratch mutate.sh: `if node_modules/.bin/brittle-bare test/index.js >/dev/null 2>&1; then SURVIVED else killed`, reported as "30 of 30 killed".
- truth: brittle-bare needs `bare` on PATH; every run ended with "env: 'bare': No such file or directory", so no mutation was tested. The rerun with PATH set, a passing baseline first, and a kill counted only on a `not ok` line also gave 30 of 30.
- evidence: node_modules/brittle/brittle-bare.js:1 (`#!/usr/bin/env bare`)
- caught_by: sanity
- landed: no
- cost_min: 5
- fix: n/a (scratch harness, rerun)
- prevention: every mutation run starts with a passing baseline

### E-011 The docs gate "zero undocumented doclets" cannot be met
- when: 2026-12-03T10:52:00Z (T+154)
- phase: WP1
- agent: planner (kickoff, main session), claude-opus-5-5
- class: E-FACT
- predicted: no
- claim: ACCEPTANCE.md AC-28: "fails on any doclet marked `undocumented`"; SPEC D18: "`jsdoc -X` reports zero undocumented doclets".
- truth: jsdoc 4.0.5 marks both the class and the constructor doclet of a documented class undocumented after merging, and lists every object key, destructured parameter, local and export alias as undocumented, so the literal rule fails on any code. The working gate counts functions, classes and top-level constants without a JSDoc comment (scripts/docs-check.sh).
- evidence: node_modules/jsdoc/lib/jsdoc/src/visitor.js:321-337
- caught_by: source-read
- landed: no
- cost_min: 10
- fix: scripts/docs-check.sh; AC-28 and D18 wording pending the human's confirmation
- prevention: gate mutation cases in WP1
- amend: 2026-12-03T11:46:23Z the human confirmed the enforced rule at G2; ACCEPTANCE AC-28 and SPEC D18 amended in the spec worktree.

### E-012 JSDoc types in probe.js and seed.js do not parse in jsdoc
- when: 2026-12-03T11:05:45Z (T+168)
- phase: WP2
- agent: builder, claude-opus-5-5
- class: E-SPEC
- predicted: no
- claim: lib/probe.js and lib/seed.js: `@param {(message: string) => void} ctx.send`, `@returns {Promise<T | typeof TIMEOUT>}`, `@returns {{finished: Promise<void>, fail: (err: any) => void}}`
- truth: jsdoc 4.0.5 parses neither arrow-function types nor `typeof`; `npm run docs:check` stops with "Unable to parse a tag's type expression" at probe.js:76, 83, 92, 107 and seed.js:35, 50, so the D18 gate fails. Function types need `@callback` typedefs.
- evidence: npm run docs:check output, 2026-12-03T11:05Z
- caught_by: test
- landed: no
- cost_min: 5
- fix: WP2 working tree, before any commit
- prevention: docs:check runs before each bucket checkpoint

### E-013 seed.js takes marks the Marks class rejects
- when: 2026-12-03T11:05:45Z (T+168)
- phase: WP2
- agent: builder, claude-opus-5-5
- class: E-API
- predicted: no
- claim: lib/seed.js: `marks.take('flushed')` and `marks.take('ready')`
- truth: lib/marks.js `take(name)` calls `known(name)`, which throws a TypeError for any name outside MARKS (lib/marks.js:74-76, 120-128); the seeder would have crashed after its announce flushed and never sent ttfp:ready. The order evidence for AC-2 needs its own hook.
- evidence: lib/marks.js:74-76, 120-128
- caught_by: source-read
- landed: no
- cost_min: 4
- fix: WP2 working tree, before the first run: an optional `trace` callback in the role context
- prevention: WP2 code is run against the WP1 modules before the checkpoint

### E-014 Test cleanup assumed node_modules/.bin/bare passes signals on
- when: 2026-12-03T11:12:04Z (T+174)
- phase: WP2
- agent: builder, claude-opus-5-5
- class: E-FACT
- predicted: no
- claim: test/probe.test.sh: `bare="$here/node_modules/.bin/bare"`, background testnet and seeder started with it, cleanup `for p in $pids; do kill "$p" 2>/dev/null; done; wait`
- truth: node_modules/.bin/bare is a Node launcher that spawns the platform binary with `suppressSignals: true`: it ignores SIGTERM, SIGINT and SIGHUP and forwards none, so `kill <pid>` never reaches Bare and `wait` blocked until the 200 s timeout killed the test. All 16 checks had passed before the hang. The real binary comes from `require('bare-runtime')()`.
- evidence: node_modules/bare-runtime/bin/bare:2-6; node_modules/bare-runtime/lib/spawn.js:31-40; probe.test.sh run of 11:08Z, 3:20 wall time under `timeout 200`
- caught_by: runtime
- landed: no
- cost_min: 8
- fix: WP2 working tree: the tests start the binary that bare-runtime resolves
- prevention: API gap G-5 records the launcher behaviour

### E-015 Malformed --bootstrap ends the probe process without a record
- when: 2026-12-03T11:29:00Z (T+191)
- phase: G2
- agent: reviewer, claude-opus-5-5
- class: E-SPEC
- predicted: no
- claim: bin.mjs:203 `bootstrap: cmd.flags.bootstrap ? cmd.flags.bootstrap.split(',') : null,`; workers/main.js:55 `const swarm = new Hyperswarm(config.bootstrap ? { bootstrap: config.bootstrap } : {})`, guarded only later at workers/main.js:66-68 "An uncaught error in this thread would end the whole process without a record (API gap G-1); a listener keeps the thread alive and sends one." `Bare.on('uncaughtException', (err) => trial.fail(err))`
- truth: SPEC S5 Parent says "Every spawn that passes the storage check yields exactly one line", and S4 defines `error` as "anything else, with a code". `new Hyperswarm()` builds the DHT, whose constructor parses every bootstrap element synchronously and throws "Bootstrap node format is host:port" for any element without a port. A trailing comma (`--bootstrap 127.0.0.1:49737,`), an empty element or a missing port therefore throws in the worker before line 68 registers any listener. By G-1 that ends the whole process (exit 134 in the WP0 runs) with no record, and 134 is outside the 0/1/2/3 exit contract. Fix: bin.mjs checks each element as host:port before App exists and writes an `error` record, or the worker registers its listeners before it builds the swarm. Derived from source, not executed in this pass.
- evidence: bin.mjs:203; workers/main.js:55, 68-69; node_modules/hyperswarm/index.js:40-41; node_modules/hyperdht/index.js:28-31; node_modules/dht-rpc/index.js:36, 1028-1032 (6.28.0); docs/API-GAPS.md:12 (G-1); docs/GROUND-TRUTH.md:41 (F4, exit 134 on a worker constructor throw)
- caught_by: reviewer
- landed: no
- cost_min: 10
- fix: n/a
- prevention: none (proposed: a probe.test.sh case with `--bootstrap "$bs,"` that expects one error record and exit 1)

### E-016 AC-27 exit-code tests omit timeout_sync and the exit 3 case
- when: 2026-12-03T11:29:00Z (T+191)
- phase: G2
- agent: reviewer, claude-opus-5-5
- class: E-SPEC
- predicted: no
- claim: test/probe.test.sh:18 "(AC-3, AC-4, AC-12, AC-27; AC-5 and AC-7 on the ok record)". The only timeout case is :136-137 `probe timeout test-timeout "$unseeded" TTFP_T_CONN_MS=2000 --out "$work/timeout.jsonl"` / `exits 'AC-27 a timeout exits 2' timeout 2`. The only exit 3 case is :160 `result "AC-4 a used storage directory exits 3 with one stderr line and no record (exit $code)" ...`
- truth: ACCEPTANCE AC-27 reads: "AC-27 tests: exit 0 for ok, 2 for timeout_conn and timeout_sync, 1 for error, 3 for a non-empty storage directory." No test produces a timeout_sync record: no test sets TTFP_T_SYNC_MS (bin.mjs:85), and no test takes the timeout_sync returns at lib/probe.js:269 and :272. The exit 3 check carries only an AC-4 title. So `npm test 2>&1 | grep -E '^(not )?ok [0-9]+ - AC-27 '` shows neither case, and AC-27 is FAIL as a [test] criterion. A test-* probe against the real seeder with a small TTFP_T_SYNC_MS should reach timeout_sync without a mock.
- evidence: ACCEPTANCE.md AC-27; test/probe.test.sh:124-160; bin.mjs:85, 181; lib/probe.js:268-272
- caught_by: reviewer
- landed: no
- cost_min: 15
- fix: n/a
- prevention: none (proposed: an AC-27 timeout_sync case, and an AC-27 title on the exit 3 case)

### E-017 AC-2 test checks a trace that seed.js writes about itself
- when: 2026-12-03T11:29:00Z (T+191)
- phase: G2
- agent: reviewer, claude-opus-5-5
- class: E-TEST
- predicted: P18
- claim: lib/seed.js:72-73 `await discovery.flushed()` / `if (trace) trace('flushed')`, :76-77 `if (trace) trace('ready')` / `send(...)`; test/integration.js:51 `send: (message) => sent.push({ message, before: steps.slice() })` and :62 `t.alike(sent[0].before, ['flushed', 'ready'], 'the announce had flushed when ready was sent')`
- truth: seed.js pushes the 'flushed' step itself, on the line after the await, so the test never observes the discovery flush. Suppose seed.js:72 loses its `await`. Then `ttfp:ready` is sent before the announce has flushed, yet the trace still reads ['flushed', 'ready'] at send time and the closing client connect (test/integration.js:65-70) still succeeds. The AC-2 test passes on the exact regression it exists to catch. AC-2 needs the order asserted against `discovery.flushed()` itself: the test must record, outside seed.js, when the PeerDiscovery returned by the real `swarm.join` settles.
- evidence: ACCEPTANCE.md AC-2; lib/seed.js:71-77; test/integration.js:44-70
- caught_by: reviewer
- landed: no
- cost_min: 10
- fix: n/a
- prevention: none (proposed: a mutation check that drops the await at lib/seed.js:72 and requires the AC-2 test to fail)

### E-018 A failed --out write leaves the probe running with no record and no watchdog
- when: 2026-12-03T11:29:00Z (T+191)
- phase: G2
- agent: reviewer, claude-opus-5-5
- class: E-SPEC
- predicted: no
- claim: bin.mjs:166-168 `if (written) return` / `written = true` / `clearTimeout(watchdog)`, then :179 `if (out) fs.appendFileSync(out, line)`; :193 `Bare.on('uncaughtException', (err) => writeRecord(parentFacts(codeOf(err))))`
- truth: The code sets `written` and clears the watchdog before it writes the line. Suppose appendFileSync throws (an --out path in a missing directory, a full disk, no permission). The exception reaches the listener at :193, and its writeRecord call returns at once at :166. No line is written, nothing calls app.exit(), and the watchdog is already gone, so the process stays up with the worker's swarm open until a signal. SPEC S5 has the watchdog write an error record after WATCHDOG_MS and requires one line per spawn. bench.sh runs trials strictly in sequence (S5 Runner), so one such trial stalls the whole scenario. Fix: set `written` and clear the watchdog only after the write succeeds, and exit non-zero with one stderr line when the write fails. Derived from source, not executed in this pass.
- evidence: bin.mjs:165-184, 193, 227-230; SPEC.md S5 "Parent" and "Runner"
- caught_by: reviewer
- landed: no
- cost_min: 5
- fix: n/a
- prevention: none (proposed: a probe.test.sh case with `--out "$work/missing/x.jsonl"` that expects a prompt non-zero exit)
- amend: 2026-12-03T11:35:36Z the errors in E-015 to E-018 were made by the builder (main session), claude-opus-5-5; the reviewer found them. Fixes in the WP2 working tree before the WP2 commit.

### E-019 Fix for E-018 calls Bare.exit while the worker runs
- when: 2026-12-03T11:35:36Z (T+198)
- phase: G2
- agent: builder, claude-opus-5-5
- class: E-API
- predicted: no
- claim: bin.mjs writeRecord catch: `console.error(...could not be written...)` then `Bare.exit(1)` and `return`, with the App and its worker still running.
- truth: The process printed the stderr line and stayed alive until the test's 30 s bound killed it (exit 137). Bare.exit(1) does not end the process while the worker thread runs; every other exit path closes the App first (`app.exit(code).finally(() => Bare.exit(code))`). The catch must take the same path with code 1.
- evidence: test/probe.test.sh case "AC-27 an unwritable --out exits 1 at once", run of 11:35Z: "not ok 20 ... (exit 137)"
- caught_by: test
- landed: no
- cost_min: 4
- fix: WP2 working tree, before the WP2 commit
- prevention: the bounded AC-27 test case

### E-020 New process test cases omit TTFP_COMMIT
- when: 2026-12-03T11:35:36Z (T+198)
- phase: G2
- agent: builder, claude-opus-5-5
- class: E-TEST
- predicted: no
- claim: test/probe.test.sh: `"$bare" "$bin" --role probe --target "$target" --bootstrap "$bs," --scenario test-badbs ...` without the environment the probe() helper sets.
- truth: Without TTFP_COMMIT the record's commit is null and test/check-record.js rejects it ("schema: commit"), so the malformed-bootstrap case failed for a test reason, not a product one. Direct calls need the same TTFP_COMMIT as the helper.
- evidence: run of 11:35Z: "not ok 19 - AC-3 a malformed --bootstrap appends one error record", "# check-record: schema: commit"
- caught_by: test
- landed: no
- cost_min: 2
- fix: WP2 working tree, before the WP2 commit
- prevention: none

### E-021 Wrong T+ width in the AC-20 test
- when: 2026-12-03T12:07:00Z (T+229)
- phase: WP4
- agent: builder (WP4 subagent), claude-opus-5-5
- class: E-TEST
- predicted: no
- claim: `includes('| G0 Kickoff      | 2026-12-03T08:36:47Z |  n/a |')`
- truth: With every T+ cell `n/a`, the column is 3 wide.
- evidence: first run, "not ok 9 - expected truthy value"
- caught_by: test
- landed: no
- cost_min: 1
- fix: WP4 working tree
- prevention: none

### E-022 Mutation harness reported crashes as survivors
- when: 2026-12-03T12:14:00Z (T+236)
- phase: WP4
- agent: builder (WP4 subagent), claude-opus-5-5
- class: E-TEST
- predicted: P18
- claim: "SURVIVED blank lines skipped", "SURVIVED record scenario equals file", "SURVIVED outside text kept"
- truth: Each run exited 134 with "Uncaught (in promise)" from the mutated code. brittle prints no `not ok` for a test that throws, so a crash is a kill, not a survivor.
- evidence: scratch mutate-one.js, "status 134"
- caught_by: sanity
- landed: no
- cost_min: 3
- fix: n/a (scratch harness)
- prevention: a crash counts as a kill

### E-023 Fixture data files without licence headers
- when: 2026-12-03T12:16:00Z (T+238)
- phase: WP4
- agent: builder (WP4 subagent), claude-opus-5-5
- class: E-SPEC
- predicted: no
- claim: five `test/fixtures/report/*.jsonl` and `*.meta.json` files with no headers
- truth: AC-15 excludes only `\.json$`, so the `.jsonl` files print MISSING, and REUSE.toml covers none of them. Replaced by `test/fixtures/report/records.js`; the five files are deleted.
- evidence: ACCEPTANCE.md AC-15
- caught_by: source-read
- landed: no
- cost_min: 5
- fix: WP4 working tree
- prevention: none

### E-024 Stage chart stacks overlapping stages
- when: 2026-12-03T11:58:00Z (T+220)
- phase: planning
- agent: planner, claude-fable-5-2 (chat)
- class: E-MEAS
- predicted: no
- claim: SPEC S5 "one stacked bar per scenario from stage p50s"
- truth: bootstrap overlaps discover, and sync includes first_block, so the length of the stack is not a duration. Built as specified, with a caption that names the overlap; whether to stack only the sequential stages is the human's decision.
- evidence: SPEC S4 Marks, Metrics
- caught_by: source-read
- landed: no
- cost_min: 5
- fix: pending
- prevention: none
- amend: 2026-12-03T12:40:57Z decided as D24 at the bucket-3 checkpoint; lib/report.js stacks only discover, connect, first_block and block to sync (sync minus first_block per trial); SPEC S5 "Report" amended.
- amend: 2026-12-03T14:48:43Z per E-034: landed yes, 5e873a4 (the overlapping stack shipped in docs/stages.svg); fixed in eb4ee59.

### E-025 Meta-file instructions invited addresses and split their order
- when: 2026-12-03T12:46:20Z (T+268)
- phase: WP5
- agent: builder, claude-opus-5-5
- class: E-PROC
- predicted: no
- claim: "sh scripts/meta.sh C-wan-open 100 '<your uplink, e.g. residential fibre, DE>' '<VPS site, e.g. datacenter, DE>' open", later "'residential <access type>, <country>' 'datacenter, <country>'", and in a separate message "Do this before committing the staged chart fix, so the new meta file still names 116db06".
- truth: The prompts never said what the fields mean, so the human entered the two IP addresses (AC-8 breach in data/, a public home address had it been committed); the order rule sat in a different message than the commit command, so the chart fix was committed first and meta.sh would name eb4ee59 instead of the measured 116db06. The instruction needs literal example values, the meaning of each field, and every order constraint in the same block.
- evidence: human terminal paste 12:44Z; human message 12:46Z "Instructions were unclear"
- caught_by: human-read
- landed: no
- cost_min: 10
- fix: meta.sh refuses addresses (AC-8 guard) and takes TTFP_COMMIT for the measured commit; data/C-wan-open.meta.json re-created by the human
- prevention: meta.sh address guard; instructions give literal values and keep order constraints in one block

### E-026 Probe waits can outlast the watchdog
- when: 2026-12-03T12:55:29Z (T+278)
- phase: WP5
- agent: builder, claude-opus-5-5
- class: E-MEAS
- predicted: no
- claim: lib/probe.js:276 `await within(bootstrapped, tConn)` after sync, on top of `within(firstPeer, tConn)` and the sync deadline `tSync` from conn.
- truth: The waits add up to T_CONN + T_SYNC + T_CONN = 90 s, above WATCHDOG_MS = 75 s, which SPEC S5 sized for T_CONN + T_SYNC. A trial with a late connection, a slow sync and a bootstrap still pending would reach every mark and still be recorded as `error WATCHDOG`. In C-wan-open the post-sync wait was at most 3.2 s over 83 ok trials; whether it caused the one WATCHDOG record (trial 4) cannot be told, since a parent-side record carries no worker marks.
- evidence: lib/probe.js:276; lib/config.js WATCHDOG_MS; data/C-wan-open.jsonl trial 4
- caught_by: sanity
- landed: yes, 3506896
- cost_min: 10
- fix: pending the human's decision (bounding the wait changes measured code)
- prevention: none
- amend: 2026-12-03T15:07:00Z fixed in c004718: the post-sync wait is bounded by the sync deadline.

### E-027 C-wan-open opens with four failures and no record of the S6 seeder wait
- when: 2026-12-03T13:07:57Z (T+290)
- phase: WP7
- agent: reviewer, claude-opus-5-5
- class: E-MEAS
- predicted: no
- claim: scripts/bench.sh:17-18 "# bench.sh: run n cold probe trials of one scenario, strictly in sequence, / # into <data>/<scenario>.jsonl (SPEC S5 "Runner", S6)." The only S6 wait in the runners is scripts/bench-testnet.sh:87-89 "# SPEC S6: the seeder is up and READY at least two minutes before trial 1." / `sleep "$settle"`, on the local testnet path only.
- truth: For a public seeder (B, C, D) nothing waits for, checks or records the S6 rule "The seeder is up and has printed READY at least two minutes before trial 1", and data/C-wan-open.meta.json has empty notes. The C file opens with a block of failures. Trials 1 to 3 are timeout_conn although discovery found a peer after 0.30 to 0.40 s (`seen` set, `conn` null). Trial 4 is error WATCHDOG with every mark but `entry` null, although its worker started. Trials 5 to 100 are 96 ok in a row (connect 89.2 and 79.7 ms in trials 5 and 6). A peer that is found and never answers fits a seeder not yet serving or a stale announcement. Apart from the post-sync wait of E-026, every worker path ends within about 60 s of join. That wait reaches 75 s only with sync after about 45 s and bootstrap still pending at 75 s, against at most 536.1 ms sync and 3998.8 ms bootstrap in the other 99 trials. So trial 4 points to a stall outside the probe logic. All four trials fall within the console activity recorded in E-025 (paste 12:44Z, eb4ee59 at 12:44:41Z). The records cannot separate a setup transient from a WAN property, yet the report will print C at 96/100. Before data/C-wan-open.* is committed, the human states when the seeder printed READY. If the rule held, the cause goes into the meta notes. If it did not, C is re-run whole with rerun_reason (AC-23).
- evidence: data/C-wan-open.jsonl:1-6, :97; data/C-wan-open.meta.json:9; probe stderr of the C run, /tmp/tmp.Rvi0KGVhS8: 100 "Hello from worker" and no other kind of line; scripts/bench.sh:17-18, 84-104; scripts/bench-testnet.sh:86-90; SPEC S6 Rules; MODEL-ERRORS.md E-025, E-026
- caught_by: reviewer
- landed: yes, 116db06 (bench.sh); data/C-wan-open.* uncommitted
- cost_min: 15
- fix: n/a
- prevention: none (proposed: for a scenario without a bootstrap list, bench.sh takes the seeder's READY time, refuses to start before two minutes have passed, and writes the time into the meta notes)
- amend: 2026-12-03T15:22:00Z fixed in 989ac8b: bench.sh waits out the S6 settle of a public seeder (TTFP_READY_AT); C was run again in full at c004718 with rerun_reason set.

### E-028 AC-8 command lists every data file on a host without hostname(1)
- when: 2026-12-03T13:07:57Z (T+290)
- phase: WP7
- agent: reviewer, claude-opus-5-5
- class: E-TEST
- predicted: no
- claim: ACCEPTANCE.md:370 `grep -rIl -e "$(hostname)" -e "$(id -un)" data`, with Expected at :373-374: "`grep` prints nothing".
- truth: hostname(1) is not installed on the build host: `hostname` ends with "command not found: hostname", exit 127. The command substitution then gives an empty pattern, `grep -e ""` matches every line, and the command prints every file under data/, so AC-8 reads FAIL on clean data. `uname -n` is POSIX and prints the node name. data/ contains neither the node name from `uname -n` nor the `id -un` value, and has no T8 match (searched in this pass).
- evidence: this pass: `hostname` exit 127, `uname -n` exit 0, search of data/ for both names and the T8 pattern with no match; ACCEPTANCE.md:366-376
- caught_by: reviewer
- landed: yes, spec repo (ACCEPTANCE.md as written at kickoff)
- cost_min: 3
- fix: n/a
- prevention: none (proposed: `$(uname -n)` in AC-8)
- amend: 2026-12-03T15:07:00Z fixed in the spec repo, efbaab3: AC-8 uses uname -n.

### E-029 No commit carries Co-Authored-By, so the AC-19 check is empty
- when: 2026-12-03T13:07:57Z (T+290)
- phase: WP7
- agent: reviewer, claude-opus-5-5
- class: E-PROC
- predicted: no
- claim: spec CLAUDE.md:101-104 "Suggested messages: Conventional Commits subject (D8), a body citing new `file:line` API evidence, then the trailers `Model-Errors: <none | E-NNN, ...>`, `Cause: <human | spec | upstream | environment>` where SPEC S10.1 needs it, and the session's `Co-Authored-By` lines." Commit 1ff24c7 ends "Model-Errors: none", with no Co-Authored-By line.
- truth: `git log --since=2026-12-03T08:17:50Z --format='%h %(trailers:key=Co-Authored-By,valueonly)'` prints an empty value for all nine commits, 27ef1dc to 1ff24c7. AC-19 inspects only commits with a `Co-Authored-By: Claude` trailer, so it passes with no input and cannot show at G5 that the HUMAN sections hold no agent text. README.md has no HUMAN marker either; the sections are HUMAN by SPEC S12 alone. The repository does not show whether the suggested messages lacked the lines or the commits dropped them. Either the trailer comes back from the next commit on, or AC-19 needs another attribution source before G5.
- evidence: git log trailer output above; ACCEPTANCE.md:140-149 (AC-19); README.md (no "HUMAN" string)
- caught_by: reviewer
- landed: yes, aaa6b05 to 1ff24c7
- cost_min: 5
- fix: n/a
- prevention: none (proposed: ledger-check.sh flags a commit since T0 without a Co-Authored-By trailer)
- amend: 2026-12-03T15:07:00Z fixed in the spec repo, efbaab3: AC-19 is attested by the human at G5; the spec CLAUDE.md drops Co-Authored-By from suggested messages.

### E-030 conn is stamped after store.replicate has run
- when: 2026-12-03T13:07:57Z (T+290)
- phase: WP7
- agent: reviewer, claude-opus-5-5
- class: E-MEAS
- predicted: no
- claim: workers/main.js:74-75 "// One replication handler for every connection, with or without updates (D3)." / `swarm.on('connection', (connection) => store.replicate(connection))`, registered before lib/probe.js:216-218 `swarm.on('connection', (/** @type {any} */ conn) => {` / `const id = conn.remotePublicKey.toString('hex')` / `if (!conns.has(id)) conns.set(id, { ns: elapsed(), index: ordinal, conn })`, which probe() adds at workers/main.js:81.
- truth: Listeners run in registration order, so the `conn` stamp follows the synchronous part of store.replicate: protocol stream creation, cork, and replicator.attachTo for each open core. SPEC S4 stamps the `connection` event itself. The delay is added to ttfp_ms, launch_ttfp_ms and connect_ms, and taken from first_block_ms and sync_ms, in every record. Its size was not measured. It is likely sub-millisecond, against an A-testnet p50 of 4.8 ms for connect and 12.3 ms for ttfp. Registering the probe's listener before the replication handler removes it and keeps the single store.replicate registration of D3. A fix after the A and C runs splits the dataset across two stamp positions; the human decides whether it lands before B and D.
- evidence: workers/main.js:75, 81; lib/probe.js:216-219; node_modules/corestore/index.js:515-545 (7.16.1); SPEC S4 "First topic peer rule"
- caught_by: reviewer
- landed: yes, 3506896
- cost_min: 5
- fix: n/a
- prevention: none
- amend: 2026-12-03T15:07:00Z fixed in c004718: replication registers after the role; scenarios A and C were run again at c004718.

### E-031 bench.sh checks the line count against its argument, not n_planned
- when: 2026-12-03T13:07:57Z (T+290)
- phase: WP7
- agent: reviewer, claude-opus-5-5
- class: E-SPEC
- predicted: no
- claim: SPEC S5 "Runner": "After the loop: fail unless the line count of `data/<scenario>.jsonl` equals n.", as built in scripts/bench.sh:106-110 `lines=$(wc -l <"$out" | tr -d ' ')` / `if [ "$lines" -ne "$n" ]; then` / `echo "bench: $out has $lines lines, expected $n (AC-21)" >&2`
- truth: AC-21 compares the line count with `n_planned` of the meta file. bench.sh reads only the commit from the meta file (:77). So `bench.sh C-wan-open 50 <key>` against a meta file with n_planned 100 ends with "complete, 50 lines" and leaves a file that fails AC-21, which AC-23 turns into a whole re-run. A and C are not affected (100 lines, n_planned 100). Comparing n with n_planned before trial 1 closes it.
- evidence: scripts/bench.sh:29, 77, 106-111; scripts/meta.sh:63; ACCEPTANCE.md:454-468 (AC-21)
- caught_by: reviewer
- landed: yes, 116db06
- cost_min: 2
- fix: n/a
- prevention: none
- amend: 2026-12-03T15:07:00Z fixed in c004718: bench.sh refuses an n other than n_planned.

### E-032 The address guard of meta.sh and T8 miss compressed IPv6
- when: 2026-12-03T13:07:57Z (T+290)
- phase: WP7
- agent: reviewer, claude-opus-5-5
- class: E-TEST
- predicted: no
- claim: scripts/meta.sh:37-40 "# AC-8: no address or home path in data/. The same pattern as tripwire T8," with `grep -qE '([0-9]{1,3}\.){3}[0-9]{1,3}|([0-9a-fA-F]{1,4}:){3,}[0-9a-fA-F]{1,4}|/home/|/Users/|/root/'`; scripts/tripwire.sh:60 (T8, SPEC Appendix A) carries the same IPv6 branch.
- truth: The IPv6 branch needs three `group:` pairs followed directly by a group. A compressed address with three or fewer groups before `::` therefore passes both checks: `2001:db8::1`, `fd12:3456::1`, `2001:4860:4860::8888`. Addresses with four or more groups before `::`, the usual /64 form, are caught. AC-8 says no file under data/ contains an IPv6 address, and E-025 shows addresses reaching meta free text by hand. A second branch for `::` with a hex group on either side closes the gap in meta.sh. T8 is Appendix A verbatim, so changing it needs the human (SPEC S10.10).
- evidence: scripts/meta.sh:40; scripts/tripwire.sh:60; ACCEPTANCE.md:366-376 (AC-8); MODEL-ERRORS.md E-025
- caught_by: reviewer
- landed: yes, 2ea28df (meta.sh), aaa6b05 (T8)
- cost_min: 3
- fix: n/a
- prevention: none
- amend: 2026-12-03T15:07:00Z fixed in c004718 for meta.sh; T8 keeps the Appendix A pattern, a change there needs the human (SPEC S10.10).

### E-033 README section 6 has no install line and carries a prose line
- when: 2026-12-03T13:07:57Z (T+290)
- phase: WP7
- agent: reviewer, claude-opus-5-5
- class: E-SPEC
- predicted: no
- claim: README.md:103-109 "## Measure against the public seeder" / "TODO(human): target key after the VPS seeder runs" / `npx bare bin.mjs --role probe --target <key> --storage "$(mktemp -d)" --no-updates`
- truth: SPEC S12 row 6 is agent-authored: "Measure against the public seeder: install line, one command". AC-32 requires sections 5 and 6 to be commands only. The section has no install line: `npx pear-install pear://brc71wpo4qc3k8baoxxqyzxpu5jjgyey5xukfpfyjgnr8azfe8sy`, the `upgrade` link of package.json and docs/RELEASE.md:7. It also holds a prose line, although the `<key>` placeholder already marks what the human fills in. If the install line waits on G4, the G4 outcome decides it; the prose line breaks AC-32 now.
- evidence: README.md:103-109; SPEC S12 row 6; ACCEPTANCE.md:534-544 (AC-32); package.json:7; docs/RELEASE.md:7
- caught_by: reviewer
- landed: yes, 5e873a4
- cost_min: 2
- fix: n/a
- prevention: none
- amend: 2026-12-03T15:07:00Z fixed in c004718: README section 6 has the install line and the probe command.

### E-034 E-024 says landed: no although the overlapping stack shipped in 5e873a4
- when: 2026-12-03T13:07:57Z (T+290)
- phase: WP7
- agent: reviewer, claude-opus-5-5
- class: E-PROC
- predicted: no
- claim: MODEL-ERRORS.md:414 "- landed: no" and :416 "- fix: pending" in E-024; the amend at :418 names no fix commit.
- truth: The overlapping stack reached 5e873a4. Its docs/stages.svg stacks boot, bootstrap, discover, connect, first_block and sync with the caption "bootstrap runs during discover; sync includes first_block", and its Model-Errors trailer names E-024. eb4ee59 replaced it; its body reads "docs/stages.svg stacked bootstrap, which overlaps discover, and sync, which contains first_block". E-024 needs an appended amend: landed yes, 5e873a4; fix eb4ee59. ledger-check.sh cannot see this, because condition 3 reads only entries that say landed: yes (scripts/ledger-check.sh:149-152).
- evidence: `git show 5e873a4:docs/stages.svg`; git log trailers (5e873a4: E-021, E-022, E-023, E-024); eb4ee59 message; MODEL-ERRORS.md:404-418
- caught_by: reviewer
- landed: yes, 5e873a4 (entry), eb4ee59 (amend)
- cost_min: 1
- fix: n/a
- prevention: none
- amend: 2026-12-03T15:07:00Z fixed in c004718: the amend line on E-024.

### E-035 Diagnostic script left a testnet and a seeder running through the measurements
- when: 2026-12-03T14:56:26Z (T+398)
- phase: WP5
- agent: builder, claude-opus-5-5
- class: E-MEAS
- predicted: no
- claim: scratch term-check.sh started `"$bare" "$wt/scripts/testnet.mjs"` and `"$bare" "$wt/bin.mjs" --role seed ...` with bare=node_modules/.bin/bare, then `kill -KILL "$sp"` and `kill -KILL "$tp"` when SIGTERM did not stop them.
- truth: node_modules/.bin/bare is the npm launcher (E-014); SIGKILL ended the launchers and orphaned the platform binaries, a ten-node testnet and a seeder on loopback, which ran from 11:10:53Z to 14:56:26Z: through both A runs, the first C run and the first ten trials of the C re-run. They were idle and on loopback only; their effect on the measured timings is likely small and was not measured. Cleanup was never checked.
- evidence: `ps -o pid,lstart,args` for PIDs 1190283 (scripts/testnet.mjs) and 1190498 (bin.mjs --role seed), started 2026-12-03T11:10:53Z
- caught_by: sanity
- landed: no
- cost_min: 5
- fix: n/a (processes stopped 14:56:26Z)
- prevention: diagnostics start the platform binary from require('bare-runtime')() and check with pgrep that nothing they started survives
- amend: 2026-12-03T14:57:00Z a third orphan of the same kind: scratchpad/uncaught/sig.js (a 1 s interval timer), started 11:11:32Z by sig-check.sh through the launcher, stopped 14:57Z. No other Bare process of this session remains besides the running C probe.
- amend: 2026-12-03T17:08:13Z correction (E-038): the testnet and seeder orphans ran beside trials 1 to 16 of the C re-run (records built before 14:56:26Z), not ten; the third orphan ran beside trials 1 to 26 (records built before 14:57:00Z). data/C-wan-open.meta.json carries no caveat; README section 9 states it.
- amend: 2026-12-03T17:08:27Z the amend above says README section 9 states it; section 9 is the human's to write (S13) and does not state it yet.

### E-036 Said the code was only on this machine; the branch was on GitHub
- when: 2026-12-03T16:41:04Z (T+503)
- phase: WP5
- agent: builder, claude-opus-5-5
- class: E-FACT
- predicted: no
- claim: Why it still needs one copy: until your G5 push, the code exists only on this machine. (16:36Z reply that offered a git bundle for the LAN host)
- truth: origin had l5y-ttfp-build at 2870953 since 16:35:14Z (update by push); the human pushes the branch after each commit, five pushes since 12:20Z. The LAN host could clone it from GitHub; the bundle was not needed.
- evidence: `git ls-remote origin l5y-ttfp-build` gives 2870953; `git reflog show origin/l5y-ttfp-build` lists five "update by push" entries, the first at 2026-12-03T12:20:35Z
- caught_by: source-read
- landed: no
- cost_min: 10
- fix: n/a (corrected in conversation at 16:45Z)
- prevention: check `git ls-remote origin` before saying where the code is; the claim came from the 'keep local until G5' answer in memory
- amend: 2026-12-03T16:42:01Z the correction went out at about 16:42Z; the fix line names 16:45Z, a time written ahead of the reply.

### E-037 B run started against a seeder the probe could not reach
- when: 2026-12-03T16:59:57Z (T+522)
- phase: WP5
- agent: builder, claude-opus-5-5
- class: E-MEAS
- predicted: no
- claim: meta.sh B-lan ... 'second host, same LAN' consistent, then the 100-trial dataset run started at once (16:41Z), after the human had said the seeder host is reached through several hops
- truth: The seeder ran in a sandbox that the probe could not reach directly: 31 of 31 recorded trials timeout_conn with the seeder found on the DHT. The S6 B condition (same LAN) was not checked, and no single smoke trial ran before the dataset run.
- evidence: data/B-lan.jsonl of the stopped run, 31 lines, outcome timeout_conn with marks_ns.seen set in each; probe NAT and seeder NAT both firewalled=true randomized=false; run stopped at 16:59:50Z (D30)
- caught_by: human-read
- landed: no
- cost_min: 20
- fix: n/a (run stopped; B runs again with a seeder on a host directly on the LAN, D30)
- prevention: before a dataset run against a new seeder, one smoke trial into a temp TTFP_DATA after the S6 settle; the meta file states only conditions the human confirmed

### E-038 E-035 undercounts the C trials run beside the orphans
- when: 2026-12-03T17:04:56Z (T+527)
- phase: WP5
- agent: builder, claude-opus-5-5
- class: E-FACT
- predicted: no
- claim: E-035 truth: the orphans ran from 11:10:53Z to 14:56:26Z, through both A runs, the first C run and the first ten trials of the C re-run
- truth: 16 records of data/C-wan-open.jsonl have ts before 14:56:26Z and 26 before 14:57:00Z, when the third orphan stopped; ts is set when the record is built, at the end of a trial. The C meta file carries no caveat.
- evidence: data/C-wan-open.jsonl, ts of trials 1 to 26; MODEL-ERRORS.md E-035 truth and amend
- caught_by: reviewer
- landed: yes, 989ac8b
- cost_min: 3
- fix: pending: an amend line on E-035 with the counts
- prevention: an entry that says how many trials something touched counts them from data/ by ts
- amend: 2026-12-03T17:39:42Z fixed in 5711305: the amend on E-035 gives 16 and 26 trials.

### E-039 AC-35 regex fails on the padded GROUND-TRUTH table
- when: 2026-12-03T17:04:56Z (T+527)
- phase: G0
- agent: builder, claude-opus-5-5
- class: E-SPEC
- predicted: no
- claim: AC-35 second command: grep -E '^\| F[0-9]+ ' docs/GROUND-TRUTH.md | grep -vcE '\| (confirmed|changed) \|', Expected 0
- truth: prettier pads the status column, so the F23 and F26 rows read '| changed   |' and the command prints 2 on correct content.
- evidence: docs/GROUND-TRUTH.md:60 and :63; ACCEPTANCE.md AC-35
- caught_by: reviewer
- landed: yes, spec repo efbaab3
- cost_min: 3
- fix: pending: AC-35 regex allows padding, in the spec repo
- prevention: each AC command runs against the real files once they exist, at the gate that names the AC
- amend: 2026-12-03T17:39:42Z fixed in the spec repo, 98f9419: the AC-35 regex allows table padding; AC-35 prints 28, then 0.

### E-040 AC-36 has no rule for a gap outside the lockfile
- when: 2026-12-03T17:04:56Z (T+527)
- phase: G0
- agent: builder, claude-opus-5-5
- class: E-SPEC
- predicted: no
- claim: AC-36 Expected: every entry has needed:, exists: and source: with a file:line at the locked version
- truth: G-4 cites hyperdht-stats@1.11.1 index.js:197-200, read from the npm tarball; hyperdht-stats is not in package-lock.json, so no locked version exists and AC-36 has no rule for it.
- evidence: docs/API-GAPS.md:37 (G-4, aaa6b05); ACCEPTANCE.md AC-36
- caught_by: reviewer
- landed: yes, spec repo efbaab3
- cost_min: 3
- fix: pending: AC-36 names the version for a package outside the lockfile, in the spec repo
- prevention: as E-039
- amend: 2026-12-03T17:39:42Z fixed in the spec repo, 98f9419: AC-36 accepts the named version of a package outside package-lock.json.

### E-041 A bin.mjs comment breaks the AC-30 D2 check
- when: 2026-12-03T17:04:56Z (T+527)
- phase: WP2
- agent: builder, claude-opus-5-5
- class: E-SPEC
- predicted: no
- claim: bin.mjs:67 comment, added with the E-015 fix: // dht-rpc throws on a node without host:port inside new Hyperswarm(), in the worker
- truth: AC-30 D2 runs grep -rn 'new Hyperswarm(' bin.mjs app.js workers lib and expects one line, in workers/main.js; the comment adds a second line.
- evidence: bin.mjs:67; ACCEPTANCE.md AC-30 D2
- caught_by: reviewer
- landed: yes, 3506896
- cost_min: 3
- fix: pending: the comment says the Hyperswarm constructor; bin.mjs is measured code, so the change waits until D has run
- prevention: as E-039, and again after each fix
- amend: 2026-12-03T17:39:42Z fixed in 5711305: the comment names the Hyperswarm constructor; AC-30 D2 prints one line.

### E-042 README lacks the statements D10, D22 and D28 ask for
- when: 2026-12-03T17:04:59Z (T+527)
- phase: G3
- agent: builder, claude-opus-5-5
- class: E-SPEC
- predicted: no
- claim: README.md at 2870953 states neither the public seeder window (D10), nor the deviation from S9 at G2 (D22), nor the overrun (D28)
- truth: D10: window stated in the README. D22: The README states the deviation from S9. D28: The README states the overrun. grep -niE 'deviation|overrun|30 days|window' README.md matches nothing.
- evidence: README.md at 2870953; SPEC S11 D10, D22, D28
- caught_by: reviewer
- landed: yes, 2870953
- cost_min: 5
- fix: pending: README time log and section 6 state them
- prevention: a decision that asks for a README statement gets the statement, or a TODO line in the README, when it is decided
- amend: 2026-12-03T17:39:42Z fixed in 5711305: README states the seeder window, the S9 deviation, the overrun and the cuts.

### E-043 Ledger summary not pasted at G1, G2 and G3
- when: 2026-12-03T17:04:59Z (T+527)
- phase: G1
- agent: builder, claude-opus-5-5
- class: E-PROC
- predicted: no
- claim: G1, G2 and G3 passed with the Summary section of MODEL-ERRORS.md empty
- truth: The ledger asks: Paste the output of scripts/ledger-check.sh --summary here at each gate.
- evidence: MODEL-ERRORS.md Summary section, empty at 2870953
- caught_by: reviewer
- landed: yes, 2870953
- cost_min: 2
- fix: pending: the summary at G3, logged late
- prevention: the gate dialog step pastes ledger-check.sh --summary before the gate row is written
- amend: 2026-12-03T17:39:42Z fixed in 5711305: the summary after G3 is pasted, labelled late.

### E-044 Spec summary lines not updated with the amendments
- when: 2026-12-03T17:04:59Z (T+527)
- phase: WP5
- agent: builder, claude-opus-5-5
- class: E-PROC
- predicted: no
- claim: Spec summary lines: SPEC.md status row says D1 to D25 and gates G0 to G2; spec CLAUDE.md says decisions D1 to D18 and AC-1 to AC-36; ACCEPTANCE.md says decisions D1 to D18 and AC-24 to AC-36 added at kickoff
- truth: S11 holds D1 to D30, ACCEPTANCE.md holds AC-1 to AC-37 (AC-37 for D25) and G3 passed at 16:27:00Z; the summary lines were not updated with the amendments.
- evidence: SPEC.md:10; spec CLAUDE.md:11-12; ACCEPTANCE.md:9-15
- caught_by: reviewer
- landed: yes, spec repo efbaab3
- cost_min: 2
- fix: pending: the three summary lines, in the spec repo
- prevention: an amendment to S11 or ACCEPTANCE.md also updates the lines that grep finds for 'D1 to D' and 'AC-1 to AC-'
- amend: 2026-12-03T17:39:42Z fixed in the spec repo, 98f9419: the summary lines name no stale ranges.

### E-045 D run measured LAN connections; the warning of the human was dismissed
- when: 2026-12-03T17:32:18Z (T+554)
- phase: WP5
- agent: builder, claude-opus-5-5
- class: E-MEAS
- predicted: no
- claim: 17:25Z: The home LAN seeder is the right one for D ... With this machine on the hotspot, the two peers no longer share a LAN. The D chain then checked only outcome ok in its smoke trial.
- truth: The smoke trial and all 50 D trials connected over a private address (path lan) while the probe NAT read randomized=true: the probe still had a route into the home LAN, so no connection crossed two NATs. The human had said the LAN peer is still on the same LAN.
- evidence: data/D-nat-nat.jsonl, 50 lines, path lan in each, nat randomized=true; smoke-d record path lan; d-chain.sh tested outcome only
- caught_by: human-read, sanity
- landed: no
- cost_min: 10
- fix: pending: the human decides on D (D33)
- prevention: each smoke check names the path class the scenario needs (B lan; C and D not lan), and a topology warning of the human is checked with a smoke trial before it is answered
- amend: 2026-12-03T17:34:09Z D is cut (D33): the probe and the seeder share the home LAN and its outbound connection in every setup at hand; no re-run. The run's files leave data/.
- amend: 2026-12-03T17:36:45Z D34 replaces the cut of D33: D runs again against a seeder the human started on a machine on another LAN; the amend above no longer holds for D.

## Entry template

```
### E-NNN <short title>
- when: <UTC ISO time> (T+<minutes>)
- phase: <planning | WP id | gate id>
- agent: <role>, <model id>
- class: <E-API | E-FACT | E-SPEC | E-MEAS | E-TEST | E-SCOPE | E-PROC>
- predicted: <P id | no>
- claim: <the wrong output, quoted, 10 lines at most>
- truth: <what is correct>
- evidence: <file:line at the locked version | URL | test name | tripwire.log:N>
- caught_by: <tripwire Tn | test | runtime | reviewer | human-read | doc-check | source-read | sanity>
- landed: <no | yes, commit>
- cost_min: <minutes lost, estimate>
- fix: <commit | spec section | n/a>
- prevention: <tripwire, test or rule added | none>
```
