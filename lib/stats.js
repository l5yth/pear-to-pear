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

/**
 * Aggregation of trial records (SPEC S4 "Aggregation", AC-9, AC-11). n is every
 * trial started; nothing leaves n. Percentiles use the trials in which the
 * metric exists, by nearest rank on the ascending sort, without interpolation.
 *
 * @module stats
 */

const { CLASSES } = require('./pathclass')

/** @import { TrialRecord } from './record' */

/** Metrics reported with p50, p95 and max (AC-11). */
const LATENCIES = Object.freeze(['ttfp', 'first_block', 'sync'])

/** Stages reported with p50 (AC-11). */
const STAGES = Object.freeze(['boot', 'bootstrap', 'discover', 'connect', 'first_block', 'sync'])

/** NAT classes of the probe, named after the punch counters of hyperdht (F16). */
const NAT_CLASSES = Object.freeze(['open', 'consistent', 'random', 'unknown'])

/** Smallest number of values for which p95 is printed (SPEC S4). */
const P95_MIN_M = 20

/** What the report prints instead of p95 below `P95_MIN_M` values. */
const NA = 'n/a'

/**
 * p50, p95 and max of one metric.
 *
 * @typedef {object} Latency
 * @property {number} m - Trials in which the metric exists.
 * @property {number|null} p50 - Median by nearest rank; null when m is 0.
 * @property {number|string|null} p95 - `'n/a'` when m < 20.
 * @property {number|null} max - Largest value; null when m is 0.
 */

/**
 * Aggregate of one scenario (AC-11).
 *
 * @typedef {object} ScenarioSummary
 * @property {number} n - Every trial started.
 * @property {number} conn - Trials that reached `conn`.
 * @property {number} conn_rate - `conn / n`.
 * @property {number} ok - Trials with outcome `ok`.
 * @property {number|null} sync_rate - `ok / conn`; null when conn is 0.
 * @property {Record<string, Latency>} latency - `ttfp`, `first_block`, `sync`.
 * @property {Record<string, number|null>} stages - p50 of every stage.
 * @property {Record<string, number>} paths - Count per path class, `unknown` included.
 * @property {Record<string, number>} nat - Count per probe NAT class.
 */

/**
 * Nearest-rank percentile: `values[ceil(q * m) - 1]` on the ascending sort.
 *
 * @param {number[]} values - Metric values; the input array is not changed.
 * @param {number} q - Quantile in (0, 1], for example 0.95.
 * @returns {number|null} The value at that rank, or null when there is none.
 * @throws {RangeError} When `q` is outside (0, 1].
 */
function percentile(values, q) {
  if (!(q > 0 && q <= 1)) throw new RangeError('Quantile out of (0, 1]: ' + q)
  if (values.length === 0) return null
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.ceil(q * sorted.length) - 1]
}

/**
 * Aggregate records per scenario, in order of first appearance.
 *
 * @param {TrialRecord[]} records - Every record of every trial started.
 * @returns {Record<string, ScenarioSummary>} Summary per scenario ID.
 */
function summarize(records) {
  /** @type {Map<string, TrialRecord[]>} */
  const groups = new Map()
  records.forEach((r) => {
    const key = String(r.scenario)
    groups.set(key, (groups.get(key) ?? []).concat([r]))
  })
  return Object.fromEntries([...groups].map(([key, rs]) => [key, scenario(rs)]))
}

/**
 * Aggregate the records of one scenario.
 *
 * @param {TrialRecord[]} rs - Records of the scenario, at least one.
 * @returns {ScenarioSummary} The aggregate.
 */
function scenario(rs) {
  const n = rs.length
  const connected = rs.filter((r) => r.marks_ns.conn !== null)
  const ok = rs.filter((r) => r.outcome === 'ok').length
  return {
    n,
    conn: connected.length,
    conn_rate: connected.length / n,
    ok,
    sync_rate: connected.length === 0 ? null : ok / connected.length,
    latency: Object.fromEntries(LATENCIES.map((k) => [k, latency(values(rs, k))])),
    stages: Object.fromEntries(STAGES.map((k) => [k, percentile(values(rs, k), 0.5)])),
    paths: count(
      connected.map((r) => (CLASSES.includes(String(r.path)) ? String(r.path) : 'unknown')),
      CLASSES
    ),
    nat: count(
      rs.map((r) => natClass(r.nat)),
      NAT_CLASSES
    )
  }
}

/**
 * p50, p95 and max of one metric.
 *
 * @param {number[]} v - Values of the trials in which the metric exists.
 * @returns {Latency} The latency summary.
 */
function latency(v) {
  return {
    m: v.length,
    p50: percentile(v, 0.5),
    p95: v.length < P95_MIN_M ? NA : percentile(v, 0.95),
    max: v.length === 0 ? null : Math.max(...v)
  }
}

/**
 * Values of one metric over the trials in which it exists.
 *
 * @param {TrialRecord[]} rs - Records.
 * @param {string} metric - Key of `ms`.
 * @returns {number[]} Non-null values in record order.
 */
function values(rs, metric) {
  return rs.map((r) => r.ms[metric]).filter((v) => typeof v === 'number')
}

/**
 * Count occurrences of each name of a fixed list.
 *
 * @param {string[]} items - Names to count; each is one of `names`.
 * @param {ReadonlyArray<string>} names - Every name, also those that never occur.
 * @returns {Record<string, number>} Count per name, in `names` order.
 */
function count(items, names) {
  return Object.fromEntries(names.map((name) => [name, items.filter((i) => i === name).length]))
}

/**
 * NAT class of a probe from its record field `nat`.
 *
 * @param {{ firewalled: boolean|null, randomized: boolean|null }} nat - Probe NAT state.
 * @returns {string} `open`, `consistent`, `random` or `unknown`.
 */
function natClass(nat) {
  if (nat.firewalled === false) return 'open'
  if (nat.firewalled === true && nat.randomized === false) return 'consistent'
  if (nat.firewalled === true && nat.randomized === true) return 'random'
  return 'unknown'
}

module.exports = { percentile, summarize, natClass, LATENCIES, STAGES, NAT_CLASSES, NA }
