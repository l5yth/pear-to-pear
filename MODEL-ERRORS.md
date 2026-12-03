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
| G1 Ground truth | | | | |
| G2 Floor | | | | |
| G3 Data | | | | |
| G4 Ship | | | | |
| G5 Publish | | | | |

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
