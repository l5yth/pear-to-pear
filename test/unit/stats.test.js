// SPDX-FileCopyrightText: 2026-2027 Afri Blanck (@l5yth)
// SPDX-License-Identifier: Apache-2.0
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

const { test } = require('brittle')
const { percentile, summarize, natClass, NA } = require('../../lib/stats')
const { build } = require('../../lib/record')

const MS = 1000000

/**
 * A built record of scenario `scenario` whose marks follow SPEC S5, with the
 * connection `extra` ms later and the given overrides.
 *
 * @param {string} scenario - Scenario ID.
 * @param {number} extra - Added to conn, core, block and sync, in ms.
 * @param {object} [over] - Builder input to replace.
 * @returns {object} The record.
 */
function trial(scenario, extra, over = {}) {
  const conn = 905 * MS + extra * MS
  return build({
    scenario,
    trial: 1,
    commit: 'abc1234',
    outcome: 'ok',
    marks_ns: {
      entry: 0,
      worker: 41 * MS,
      swarm: 58 * MS,
      join: 58400000,
      dht: 512 * MS,
      seen: 760 * MS,
      conn,
      core: conn + 16 * MS,
      block: conn + 39 * MS,
      sync: conn + (225 + extra) * MS
    },
    conn_index: 0,
    path: 'local',
    nat: { firewalled: true, randomized: false },
    updates: false,
    spawn_ms: 1000,
    entry_wall_ms: 1096,
    ...over
  })
}

/**
 * A record of a trial that never connected.
 *
 * @param {string} scenario - Scenario ID.
 * @param {object} [over] - Builder input to replace.
 * @returns {object} The record.
 */
function noConn(scenario, over = {}) {
  return trial(scenario, 0, {
    outcome: 'timeout_conn',
    marks_ns: { entry: 0, worker: 41 * MS, swarm: 58 * MS, join: 58400000, dht: 512 * MS },
    ...over
  })
}

test('AC-9 nearest rank for m = 1 and m = 2, without interpolation', (t) => {
  t.is(percentile([42], 0.5), 42)
  t.is(percentile([42], 0.95), 42)
  t.is(percentile([20, 10], 0.5), 10, 'rank ceil(1) = 1, not the mean 15')
  t.is(percentile([20, 10], 0.95), 20, 'rank ceil(1.9) = 2')
})

test('AC-9 nearest rank with ties', (t) => {
  t.is(percentile([5, 9, 5, 5], 0.5), 5)
  t.is(percentile([5, 9, 5, 5], 0.75), 5, 'rank 3 of [5, 5, 5, 9]')
  t.is(percentile([5, 9, 5, 5], 0.95), 9, 'rank ceil(3.8) = 4')
  t.is(percentile([3, 1, 3, 2, 3], 0.5), 3, 'rank 3 of [1, 2, 3, 3, 3]')
})

test('AC-9 nearest rank for m = 100', (t) => {
  // 1 to 100 in a scrambled order: 37 is coprime with 100.
  const values = Array.from({ length: 100 }, (_, i) => ((i * 37) % 100) + 1)
  const copy = [...values]
  t.is(percentile(values, 0.5), 50, 'interpolation would give 50.5')
  t.is(percentile(values, 0.95), 95, 'interpolation would give 95.05')
  t.is(percentile(values, 0.99), 99)
  t.is(percentile(values, 1), 100)
  t.is(percentile(values, 0.01), 1)
  t.alike(values, copy, 'the input is not sorted in place')
})

test('AC-9 percentile of no values is null; q outside (0, 1] throws', async (t) => {
  t.is(percentile([], 0.5), null)
  await t.exception.all(() => percentile([1], 0), /Quantile out of \(0, 1\]: 0/)
  await t.exception.all(() => percentile([1], 1.5), /Quantile/)
  await t.exception.all(() => percentile([1], NaN), /Quantile/)
})

test('AC-9 summarize keeps failed trials in n and uses m for percentiles', (t) => {
  const records = []
  for (let i = 0; i < 20; i++) {
    records.push(trial('A-testnet', i, i === 19 ? { path: undefined } : {}))
  }
  // Failed trials: one timeout_sync after a connection, three timeout_conn, one watchdog.
  records.push(
    trial('A-testnet', 50, {
      outcome: 'timeout_sync',
      path: 'open',
      marks_ns: {
        ...records[0].marks_ns,
        conn: 955 * MS,
        core: 971 * MS,
        block: 996 * MS,
        sync: null
      }
    })
  )
  records.push(noConn('A-testnet'), noConn('A-testnet'), noConn('A-testnet'))
  records.push(noConn('A-testnet', { outcome: 'error', error: 'WATCHDOG' }))
  const s = summarize(records)['A-testnet']
  t.is(s.n, 25, 'every trial started')
  t.is(s.conn, 21)
  t.is(s.conn_rate, 21 / 25)
  t.is(s.ok, 20)
  t.is(s.sync_rate, 20 / 21)
  // ttfp: 846.6 + i for the 20 ok trials, 896.6 for timeout_sync; m = 21.
  t.alike(s.latency.ttfp, { m: 21, p50: 856.6, p95: 865.6, max: 896.6 })
  // first_block: 39 for the ok trials, 41 for timeout_sync.
  t.alike(s.latency.first_block, { m: 21, p50: 39, p95: 39, max: 41 })
  // sync: 225 + i for the ok trials only; m = 20.
  t.alike(s.latency.sync, { m: 20, p50: 234, p95: 243, max: 244 })
  t.alike(s.stages, {
    boot: 96,
    bootstrap: 454,
    discover: 701.6,
    connect: 155,
    first_block: 39,
    sync: 234
  })
  t.alike(s.paths, { local: 19, lan: 0, open: 1, punched: 0, unknown: 1 })
  t.alike(s.nat, { open: 0, consistent: 25, random: 0, unknown: 0 })
})

test('AC-9 p95 is n/a for m < 20 and a value from m = 20', (t) => {
  const records = Array.from({ length: 19 }, (_, i) => trial('B-lan', i))
  const below = summarize(records)['B-lan'].latency.ttfp
  t.is(below.m, 19)
  t.is(below.p95, 'n/a')
  t.is(NA, 'n/a')
  t.is(below.p50, 855.6, 'p50 is still printed')
  records.push(trial('B-lan', 19))
  t.is(summarize(records)['B-lan'].latency.ttfp.p95, 864.6, 'rank 19 of 20')
})

test('AC-9 a scenario without connections keeps n and reports no latency', (t) => {
  const s = summarize([noConn('D-nat-nat'), noConn('D-nat-nat')])['D-nat-nat']
  t.is(s.n, 2)
  t.is(s.conn, 0)
  t.is(s.conn_rate, 0)
  t.is(s.ok, 0)
  t.is(s.sync_rate, null)
  t.alike(s.latency.ttfp, { m: 0, p50: null, p95: 'n/a', max: null })
  t.is(s.stages.connect, null)
  t.is(s.stages.bootstrap, 454, 'stages before conn still count')
  t.alike(s.paths, { local: 0, lan: 0, open: 0, punched: 0, unknown: 0 })
})

test('AC-9 summarize groups scenarios in order of first appearance', (t) => {
  const s = summarize([trial('C-wan-open', 0), noConn('A-testnet'), trial('C-wan-open', 1)])
  t.alike(Object.keys(s), ['C-wan-open', 'A-testnet'])
  t.is(s['C-wan-open'].n, 2)
  t.is(s['A-testnet'].n, 1)
  t.alike(summarize([]), {})
})

test('AC-9 path counts map an unknown class to unknown', (t) => {
  const r = trial('A-testnet', 0)
  const s = summarize([{ ...r, path: 'relayed' }, r])['A-testnet']
  t.alike(s.paths, { local: 1, lan: 0, open: 0, punched: 0, unknown: 1 })
})

test('AC-9 NAT class counts of the probe', (t) => {
  t.is(natClass({ firewalled: false, randomized: true }), 'open')
  t.is(natClass({ firewalled: true, randomized: false }), 'consistent')
  t.is(natClass({ firewalled: true, randomized: true }), 'random')
  t.is(natClass({ firewalled: true, randomized: null }), 'unknown')
  t.is(natClass({ firewalled: null, randomized: false }), 'unknown')
  const s = summarize([
    trial('A', 0, { nat: { firewalled: false, randomized: false } }),
    trial('A', 1, { nat: { firewalled: true, randomized: true } }),
    trial('A', 2, { nat: {} }),
    trial('A', 3)
  ]).A
  t.alike(s.nat, { open: 1, consistent: 1, random: 1, unknown: 1 })
})
