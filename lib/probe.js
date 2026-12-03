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
 * Probe role: one cold trial against the target core (SPEC S4, S5 "Probe").
 * @module lib/probe
 */

/** Hypercore, for the static `discoveryKey` of the target (F20). */
const Hypercore = require('hypercore')
/** Platform and CPU for the record's `host` field. */
const os = require('bare-os')
/** Monotonic clock for the connection timestamps (only clock reader, AC-25). */
const clock = require('./clock.js')
const { BLOCKS, BLOCK_BYTES, T_CONN_MS, T_SYNC_MS } = require('./config.js')
const { classify } = require('./pathclass.js')

/**
 * Versions of the stack for the record. Static requires, so the standalone
 * build bundles them (SPEC S13, P15).
 */
const VERSIONS = {
  hyperswarm: require('hyperswarm/package.json').version,
  hyperdht: require('hyperdht/package.json').version,
  hypercore: require('hypercore/package.json').version,
  corestore: require('corestore/package.json').version,
  'pear-runtime': require('pear-runtime/package').version
}

/** Value a timed-out wait resolves to. */
const TIMEOUT = Symbol('timeout')

/**
 * Writes one message to the parent over the worker pipe.
 * @callback Send
 * @param {string} message The message.
 * @returns {void}
 */

/**
 * Ends a running trial with an error record.
 * @callback Fail
 * @param {any} err The cause.
 * @returns {void}
 */

/**
 * A running trial.
 * @typedef {object} Trial
 * @property {Promise<void>} finished Settles once the record is sent.
 * @property {Fail} fail Ends the trial with an error record (API gap G-1).
 */

/**
 * No operation, for promises whose rejection is already accounted for.
 * @returns {void}
 */
function noop() {}

/**
 * Parse a core key given as 64 hex characters.
 * @param {unknown} hex The `--target` value.
 * @returns {Buffer | null} The 32-byte key, or null when the value is not one.
 */
function parseKey(hex) {
  if (typeof hex !== 'string' || !/^[0-9a-fA-F]{64}$/.test(hex)) return null
  return Buffer.from(hex, 'hex')
}

/**
 * Holepunch counters of the DHT (F16).
 * @typedef {object} Punches
 * @property {number} open Punches to an open remote.
 * @property {number} consistent Punches through a consistent NAT.
 * @property {number} random Punches through a randomized NAT.
 */

/**
 * Snapshot the holepunch counters of the DHT (F16), or null when the locked
 * version has none; path class `unknown` follows from null (SPEC S5).
 * @param {any} swarm The worker's Hyperswarm.
 * @returns {Punches | null} Counters.
 */
function punches(swarm) {
  const p = swarm.dht && swarm.dht.stats && swarm.dht.stats.punches
  if (!p) return null
  return { open: p.open, consistent: p.consistent, random: p.random }
}

/**
 * Map an error to an upper-case record code.
 * @param {any} err Anything thrown or rejected.
 * @returns {string} The error's own code when it has the right shape, else UNCAUGHT.
 */
function codeOf(err) {
  const code = err && err.code
  return typeof code === 'string' && /^[A-Z][A-Z0-9_]*$/.test(code) ? code : 'UNCAUGHT'
}

/**
 * Race a promise against a timer.
 * @template T
 * @param {Promise<T>} promise What to wait for.
 * @param {number} ms Milliseconds to wait at most.
 * @returns {Promise<T | symbol>} The value, or the TIMEOUT symbol.
 */
function within(promise, ms) {
  promise.catch(noop)
  /** @type {Promise<T | symbol>} */
  const raced = new Promise((resolve, reject) => {
    const timer = setTimeout(() => resolve(TIMEOUT), Math.max(0, ms))
    promise.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (err) => {
        clearTimeout(timer)
        reject(err)
      }
    )
  })
  return raced
}

/**
 * Start one trial. The synchronous part registers the listeners and joins the
 * topic before the first await, in the tick the worker built the swarm in
 * (SPEC S4 `join`, AC-5). Exactly one `ttfp:record` message is sent.
 * @param {object} ctx Role context from the worker.
 * @param {any} ctx.swarm The worker's Hyperswarm; the probe constructs none.
 * @param {any} ctx.store The worker's Corestore; the probe constructs none.
 * @param {any} ctx.config Seventh positional: `target`, `entry` (mono ns of
 *   the parent's entry mark, as a string), `bootstrap`, `updates`, `version`,
 *   and the test-only `t_conn_ms` and `t_sync_ms`.
 * @param {any} ctx.marks Marks of this process, origin at `entry`.
 * @param {Send} ctx.send Writes one message to the parent.
 * @returns {Trial} The running trial and a way to end it with an error record.
 */
function probe({ swarm, store, config, marks, send }) {
  const origin = BigInt(config.entry)
  /**
   * Time since the parent's `entry` mark.
   * @returns {number} Nanoseconds.
   */
  const elapsed = () => Number(clock.mono() - origin)
  const tConn = config.t_conn_ms || T_CONN_MS
  const tSync = config.t_sync_ms || T_SYNC_MS
  let sent = false
  /** @type {number | null} */
  let connIndex = null
  /** @type {string | null} */
  let path = null

  /**
   * Send the trial's facts once; later calls are ignored.
   * @param {string} outcome ok, timeout_conn, timeout_sync or error.
   * @param {string | null} error Upper-case code for an error outcome.
   * @returns {void}
   */
  function finish(outcome, error) {
    if (sent) return
    sent = true
    const facts = {
      outcome,
      error,
      marks_ns: marks.toJSON(),
      conn_index: connIndex,
      path,
      nat: { firewalled: swarm.dht.firewalled, randomized: swarm.dht.randomized },
      updates: config.updates !== false,
      payload: { blocks: BLOCKS, bytes: BLOCKS * BLOCK_BYTES },
      versions: { app: config.version || null, bare: Bare.version, ...VERSIONS },
      host: { platform: os.platform(), arch: os.arch() }
    }
    send('ttfp:record ' + JSON.stringify(facts))
  }

  /**
   * End the trial with an error record.
   * @param {any} err The cause.
   * @returns {void}
   */
  const fail = (err) => finish('error', codeOf(err))

  const key = parseKey(config.target)
  if (key === null) {
    finish('error', 'INVALID_TARGET')
    return { finished: Promise.resolve(), fail }
  }

  // First connection per remote key; conn_index counts every connection.
  const conns = new Map()
  let ordinal = 0
  /** @type {Punches | null} */
  let before = null
  /** @type {Promise<void>} */
  let bootstrapped = Promise.resolve()
  /** @type {any} */
  let core = null
  /** @type {Promise<any>} */
  let firstPeer = Promise.resolve(null)
  try {
    swarm.on('connection', (/** @type {any} */ conn) => {
      const id = conn.remotePublicKey.toString('hex')
      if (!conns.has(id)) conns.set(id, { ns: elapsed(), index: ordinal, conn })
      ordinal++
    })
    // `update` fires when discovery inserts a peer and the attempt starts (F11).
    swarm.on('update', () => {
      if (swarm.peers.size > 0) marks.take('seen')
    })

    before = punches(swarm)
    swarm.join(Hypercore.discoveryKey(key), { client: true, server: false })
    marks.take('join')
    // Observed, never awaited before join (SPEC S4 `dht`, AC-5).
    bootstrapped = swarm.dht.fullyBootstrapped().then(() => marks.take('dht'))
    bootstrapped.catch(noop)

    core = store.get({ key })
    // The listener registers a replication monitor, so attach it before any
    // replication can start (hypercore index.js:111).
    firstPeer = new Promise((resolve) => core.once('peer-add', resolve))
  } catch (err) {
    // A throw here would escape before the worker's listeners exist (G-1).
    fail(err)
    return { finished: Promise.resolve(), fail }
  }

  /**
   * The asynchronous part of the trial: first topic peer, first block, sync.
   * @returns {Promise<void>}
   */
  async function run() {
    const peer = await within(firstPeer, tConn)
    if (peer === TIMEOUT) return finish('timeout_conn', null)
    marks.take('core')
    // First topic peer rule (SPEC S4): the connection whose remote key is the
    // first peer-add's key; the topic list of peerInfo is not used (F13).
    const first = conns.get(peer.remotePublicKey.toString('hex'))
    if (!first) return finish('error', 'CONN_UNMATCHED')
    marks.set('conn', first.ns)
    connIndex = first.index
    const raw = first.conn.rawStream
    path = classify({
      local: Boolean(config.bootstrap),
      remoteHost: raw ? raw.remoteHost : null,
      before,
      after: punches(swarm)
    })
    /**
     * Milliseconds left until the sync deadline, T_SYNC_MS after conn (SPEC S4).
     * @returns {number} Remaining ms, negative once passed.
     */
    const left = () => tSync - (elapsed() - first.ns) / 1e6
    if ((await within(core.get(0), left())) === TIMEOUT) return finish('timeout_sync', null)
    marks.take('block')
    const download = core.download({ start: 0, end: BLOCKS })
    if ((await within(download.done(), left())) === TIMEOUT) return finish('timeout_sync', null)
    marks.take('sync')
    // Every mark is taken; waiting for a pending bootstrap here is teardown
    // time and lies outside every metric (an ok record needs `dht`, AC-6).
    // Bounded by the sync deadline, so a trial ends within T_CONN + T_SYNC,
    // the budget the watchdog of SPEC S5 is sized for (E-026); a bootstrap
    // still pending then leaves `dht` null and the record says MARK_ORDER.
    await within(bootstrapped, left())
    finish('ok', null)
  }

  const finished = run().catch(fail)
  return { finished, fail }
}

module.exports = { probe, parseKey, codeOf }
