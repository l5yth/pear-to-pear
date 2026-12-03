<!-- SPDX-FileCopyrightText: 2026-2027 Afri Blanck (@l5yth) -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

# Model error ledger (report fixture)

<!-- prettier-ignore-start -->
**T0:** `2026-12-03T08:17:50Z`

## Gate log

| Gate | Time (UTC) | T+ | Decision | `ledger-check.sh` |
|---|---|---|---|---|
| G0 Kickoff | 2026-12-03T08:36:47Z | 0:18 | pass | not installed yet |
| G1 Ground truth | 2026-12-03T10:31:35Z | 2:13 | pass | ok |
| G2 Floor | 2026-12-03T11:46:23Z | 3:28 | pass | ok |
| G3 Data | | | | |

## Predictions

| ID | Predicted model error | Detector | Fired |
|---|---|---|---|
| P7 | Mocked network or a foreign test framework | T7, reviewer | |

## Entries

### E-001 A false fact
- when: 2026-12-03T08:20:00Z (T+2)
- class: E-FACT
- predicted: no
- caught_by: source-read
- cost_min: 0

### E-002 A test that cannot fail
- class: E-TEST
- predicted: P18
- caught_by: doc-check, source-read
- cost_min: 4

### E-003 A second test
- class: E-TEST
- predicted: P7
- caught_by: source-read
- cost_min: n/a
- amend: 2026-12-03T09:00:00Z a correction

### E-004 A class outside S10.2
- class: E-OTHER
- predicted: no
- caught_by: test
- cost_min: 2.5

## Notes

- class: E-PROC
- cost_min: 50

## Entry template

```
### E-099 An entry inside a code fence
- class: E-PROC
- predicted: P1
- caught_by: tripwire T1
- cost_min: 99
```
<!-- prettier-ignore-end -->
