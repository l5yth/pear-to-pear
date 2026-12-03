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
 * Schema 1 trial records (SPEC S5 "Record", AC-24). A record is built from an
 * allow-list: every field is copied by name and checked against a fixed set or
 * a strict pattern, so no IP address, port, host name, file path or user name
 * in the input reaches the output, whatever keys the input carries (AC-8).
 *
 * @module record
 */

/** Wall clock for the record timestamp `ts`. */
const clock = require('./clock')
const { SCHEMA, MARKS, MS, BLOCKS, BLOCK_BYTES } = require('./config')
const { Marks, checkOrder, MARK_ORDER } = require('./marks')
const { CLASSES } = require('./pathclass')

/** Outcomes of a trial (SPEC S4). */
const OUTCOMES = Object.freeze(['ok', 'timeout_conn', 'timeout_sync', 'error'])

/** Top-level keys in record order (SPEC S5, AC-24). */
const KEYS = Object.freeze([
  'schema',
  'scenario',
  'trial',
  'ts',
  'commit',
  'outcome',
  'error',
  'marks_ns',
  'ms',
  'conn_index',
  'path',
  'nat',
  'rtt_ms',
  'updates',
  'payload',
  'versions',
  'host'
])

/** Keys of `versions` in record order (SPEC S5). */
const VERSION_KEYS = Object.freeze([
  'app',
  'bare',
  'hyperswarm',
  'hyperdht',
  'hypercore',
  'corestore',
  'pear-runtime'
])

/** Platforms a record may name; any other string could be a host name. */
const PLATFORMS = Object.freeze(['android', 'darwin', 'ios', 'linux', 'win32'])

/** Architectures a record may name. */
const ARCHS = Object.freeze([
  'arm',
  'arm64',
  'ia32',
  'loong64',
  'mips',
  'mipsel',
  'ppc64',
  'riscv64',
  's390x',
  'x64'
])

/** Scenario ID: no dot, colon or slash, so no address, host name or path. */
const SCENARIO_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/

/** Abbreviated or full git commit hash. */
const COMMIT_RE = /^[0-9a-f]{7,40}$/

/** Upper-case error code. */
const CODE_RE = /^[A-Z][A-Z0-9_]{0,63}$/

/** Semantic version with an optional `v`; three numeric parts, so never IPv4. */
const VERSION_RE = /^(v?\d{1,9}\.\d{1,9}\.\d{1,9}([-+][0-9A-Za-z.-]{1,64})?)?$/

/** ISO 8601 UTC timestamp as written by `clock.iso`. */
const TS_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/

/** Error code when the input outcome is not one of `OUTCOMES`. */
const BAD_OUTCOME = 'BAD_OUTCOME'

/** Error code when an `error` outcome comes without a valid code. */
const UNKNOWN = 'UNKNOWN'

/** Nanoseconds per millisecond. */
const NS_PER_MS = 1e6

/**
 * A schema 1 record (SPEC S5).
 *
 * @typedef {object} TrialRecord
 * @property {number} schema - Always 1.
 * @property {string|null} scenario - Scenario ID, for example `A-testnet`.
 * @property {number|null} trial - Trial number, from 1.
 * @property {string} ts - ISO 8601 UTC time the record was built.
 * @property {string|null} commit - Git commit of the probe.
 * @property {string} outcome - `ok`, `timeout_conn`, `timeout_sync` or `error`.
 * @property {string|null} error - Upper-case code when `outcome` is `error`.
 * @property {Record<string, number|null>} marks_ns - Marks in ns since `entry`.
 * @property {Record<string, number|null>} ms - Metrics of SPEC S4 in ms.
 * @property {number|null} conn_index - Ordinal of the first topic connection.
 * @property {string|null} path - Path class; null without a connection.
 * @property {{ firewalled: boolean|null, randomized: boolean|null }} nat - Probe NAT state.
 * @property {null} rtt_ms - Always null in schema 1 (D20, API gap G-2).
 * @property {boolean|null} updates - Whether the updater was enabled.
 * @property {{ blocks: number|null, bytes: number|null }} payload - Measured payload.
 * @property {Record<string, string|null>} versions - Versions of the stack.
 * @property {{ platform: string|null, arch: string|null }} host - Platform and CPU only.
 */

/**
 * Build a schema 1 record from the facts of one trial. Fields not named here
 * are dropped. An `ok` outcome whose marks break the order becomes `error`
 * with code `MARK_ORDER` (AC-6).
 *
 * @param {Record<string, unknown>} input - Trial facts: `scenario`, `trial`,
 *   `commit`, `outcome`, `error`, `marks_ns` (an object or a `Marks`),
 *   `conn_index`, `path`, `nat`, `updates`, `payload`, `versions`, `host`,
 *   and for the metrics `spawn_ms` and `entry_wall_ms` (wall ms).
 * @returns {TrialRecord} The record, keys in SPEC S5 order.
 */
function build(input) {
  const src = objectOf(input)
  const marks = marksOf(src.marks_ns)
  const given = oneOf(src.outcome, OUTCOMES)
  let outcome = given ?? 'error'
  // Upper-case code when the outcome is `error`.
  /** @type {string|null} */
  let error = null
  if (given === null) error = BAD_OUTCOME
  else if (given === 'error') error = match(src.error, CODE_RE) ?? UNKNOWN
  else if (given === 'ok' && checkOrder(marks, 'ok') !== null) {
    outcome = 'error'
    error = MARK_ORDER
  }
  const reached = marks.conn !== null
  const nat = objectOf(src.nat)
  const payload = objectOf(src.payload)
  const versions = objectOf(src.versions)
  const host = objectOf(src.host)
  return {
    schema: SCHEMA,
    scenario: match(src.scenario, SCENARIO_RE),
    trial: integer(src.trial, 1),
    ts: clock.iso(clock.wall()),
    commit: match(src.commit, COMMIT_RE),
    outcome,
    error,
    marks_ns: marks,
    ms: metrics(marks, finite(src.spawn_ms), finite(src.entry_wall_ms)),
    conn_index: reached ? integer(src.conn_index, 0) : null,
    path: reached ? (oneOf(src.path, CLASSES) ?? 'unknown') : null,
    nat: { firewalled: flag(nat.firewalled), randomized: flag(nat.randomized) },
    rtt_ms: null,
    updates: flag(src.updates),
    payload: {
      blocks: payload.blocks === undefined ? BLOCKS : integer(payload.blocks, 0),
      bytes: payload.bytes === undefined ? BLOCKS * BLOCK_BYTES : integer(payload.bytes, 0)
    },
    versions: Object.fromEntries(VERSION_KEYS.map((k) => [k, match(versions[k], VERSION_RE)])),
    host: { platform: oneOf(host.platform, PLATFORMS), arch: oneOf(host.arch, ARCHS) }
  }
}

/**
 * Derive the metrics of SPEC S4 from the marks, in ms rounded to 0.1 ms. A
 * metric is null when a mark it needs is null.
 *
 * @param {Record<string, number|null>} m - Marks in ns since `entry`.
 * @param {number|null} spawnMs - Wall ms just before the runner's exec.
 * @param {number|null} entryWallMs - Wall ms at the `entry` mark.
 * @returns {Record<string, number|null>} Metrics in `MS` order.
 */
function metrics(m, spawnMs, entryWallMs) {
  // boot_ms spans two processes on one host, so it is a wall-clock difference.
  const boot = spawnMs === null || entryWallMs === null ? null : entryWallMs - spawnMs
  const launch =
    boot === null || m.entry === null || m.conn === null
      ? null
      : boot + (m.conn - m.entry) / NS_PER_MS
  return {
    boot: tenth(boot),
    ttfp: span(m.join, m.conn),
    launch_ttfp: tenth(launch),
    bootstrap: span(m.swarm, m.dht),
    discover: span(m.join, m.seen),
    connect: span(m.seen, m.conn),
    first_block: span(m.conn, m.block),
    sync: span(m.conn, m.sync)
  }
}

/**
 * Duration between two marks.
 *
 * @param {number|null} from - Start mark in ns.
 * @param {number|null} to - End mark in ns.
 * @returns {number|null} Milliseconds rounded to 0.1, or null when a mark is null.
 */
function span(from, to) {
  return from === null || to === null ? null : tenth((to - from) / NS_PER_MS)
}

/**
 * Round milliseconds to 0.1 ms.
 *
 * @param {number|null} ms - Milliseconds.
 * @returns {number|null} The rounded value, or null.
 */
function tenth(ms) {
  return ms === null ? null : Math.round(ms * 10) / 10
}

/**
 * Normalise the marks of the input to every name of `MARKS`, as plain numbers.
 *
 * @param {unknown} value - A `Marks` instance or an object of ns values.
 * @returns {Record<string, number|null>} Marks in `MARKS` order.
 */
function marksOf(value) {
  const raw = value instanceof Marks ? value.toJSON() : objectOf(value)
  return Object.fromEntries(MARKS.map((name) => [name, nanos(raw[name])]))
}

/**
 * Read a mark value.
 *
 * @param {unknown} value - A number or a bigint of ns.
 * @returns {number|null} A plain number, or null for anything else.
 */
function nanos(value) {
  return typeof value === 'bigint' ? Number(value) : finite(value)
}

/**
 * Read a finite number.
 *
 * @param {unknown} value - Candidate.
 * @returns {number|null} The number, or null.
 */
function finite(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

/**
 * Read an integer at or above a minimum.
 *
 * @param {unknown} value - Candidate.
 * @param {number} min - Smallest allowed value.
 * @returns {number|null} The integer, or null.
 */
function integer(value, min) {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= min ? value : null
}

/**
 * Read a boolean.
 *
 * @param {unknown} value - Candidate.
 * @returns {boolean|null} The boolean, or null.
 */
function flag(value) {
  return typeof value === 'boolean' ? value : null
}

/**
 * Read a string that matches a pattern in full.
 *
 * @param {unknown} value - Candidate.
 * @param {RegExp} re - Anchored pattern.
 * @returns {string|null} The string, or null.
 */
function match(value, re) {
  return typeof value === 'string' && re.test(value) ? value : null
}

/**
 * Read one string of a fixed set.
 *
 * @param {unknown} value - Candidate.
 * @param {ReadonlyArray<string>} allowed - The set.
 * @returns {string|null} The string, or null.
 */
function oneOf(value, allowed) {
  return typeof value === 'string' && allowed.includes(value) ? value : null
}

/**
 * Read an object.
 *
 * @param {unknown} value - Candidate.
 * @returns {Record<string, unknown>} The object, or an empty one.
 */
function objectOf(value) {
  return typeof value === 'object' && value !== null
    ? /** @type {Record<string, unknown>} */ (value)
    : {}
}

/**
 * List the schema problems of a record (AC-24). The other builder's tests and
 * the runner use it on every line they write.
 *
 * @param {unknown} record - A parsed record.
 * @returns {string[]} One entry per problem; empty when the record is valid.
 */
function validate(record) {
  const r = objectOf(record)
  const m = objectOf(r.marks_ns)
  const ms = objectOf(r.ms)
  const nat = objectOf(r.nat)
  const payload = objectOf(r.payload)
  const versions = objectOf(r.versions)
  const host = objectOf(r.host)
  const conn = m.conn ?? null
  // Problem name to whether the record passes that check, in report order.
  /** @type {Record<string, boolean>} */
  const checks = {
    keys: sameKeys(r, KEYS),
    marks_ns: sameKeys(m, MARKS) && MARKS.every((k) => m[k] === null || finite(m[k]) !== null),
    ms: sameKeys(ms, MS) && MS.every((k) => ms[k] === null || finite(ms[k]) !== null),
    schema: r.schema === SCHEMA,
    scenario: match(r.scenario, SCENARIO_RE) !== null,
    trial: integer(r.trial, 1) !== null,
    ts: match(r.ts, TS_RE) !== null,
    commit: match(r.commit, COMMIT_RE) !== null,
    outcome: oneOf(r.outcome, OUTCOMES) !== null,
    error: r.outcome === 'error' ? match(r.error, CODE_RE) !== null : r.error === null,
    order: r.outcome !== 'ok' || checkOrder(m, 'ok') === null,
    conn_index: conn === null ? r.conn_index === null : integer(r.conn_index, 0) !== null,
    path: conn === null ? r.path === null : oneOf(r.path, CLASSES) !== null,
    nat: sameKeys(nat, ['firewalled', 'randomized']) && isFlags(nat),
    rtt_ms: r.rtt_ms === null,
    updates: typeof r.updates === 'boolean',
    payload: sameKeys(payload, ['blocks', 'bytes']) && isCounts(payload),
    versions: sameKeys(versions, VERSION_KEYS),
    host: sameKeys(host, ['platform', 'arch'])
  }
  return Object.keys(checks).filter((name) => !checks[name])
}

/**
 * Tell whether an object has exactly these keys in this order.
 *
 * @param {Record<string, unknown>} o - Object to test.
 * @param {ReadonlyArray<string>} keys - Expected keys.
 * @returns {boolean} True on an exact match.
 */
function sameKeys(o, keys) {
  return Object.keys(o).join() === keys.join()
}

/**
 * Tell whether every value is a boolean or null.
 *
 * @param {Record<string, unknown>} o - Object to test.
 * @returns {boolean} True when it holds.
 */
function isFlags(o) {
  return Object.values(o).every((v) => v === null || typeof v === 'boolean')
}

/**
 * Tell whether every value is a non-negative integer or null.
 *
 * @param {Record<string, unknown>} o - Object to test.
 * @returns {boolean} True when it holds.
 */
function isCounts(o) {
  return Object.values(o).every((v) => v === null || integer(v, 0) !== null)
}

module.exports = { build, validate, KEYS, OUTCOMES }
