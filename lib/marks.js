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
 * Probe-side marks on the mono clock and the mark order invariant (SPEC S4
 * "Marks", AC-6).
 *
 * @module marks
 */

/** Mono clock for `take`. */
const clock = require('./clock')
const { MARKS } = require('./config')

/** Marks that must not decrease, in this order (SPEC S4, AC-6). */
const CHAIN = Object.freeze([
  'entry',
  'worker',
  'swarm',
  'join',
  'seen',
  'conn',
  'core',
  'block',
  'sync'
])

/** Error code of a record whose marks break the order (AC-6). */
const MARK_ORDER = 'MARK_ORDER'

/**
 * Times of one trial, in nanoseconds since the `entry` mark.
 */
class Marks {
  /**
   * Start a timeline whose `entry` mark is 0.
   *
   * @param {bigint} originNs - Mono time of `entry`, from `clock.mono()`.
   */
  constructor(originNs) {
    /**
     * Mono time of `entry`.
     *
     * @type {bigint}
     */
    this.origin = originNs
    /**
     * Mark name to ns since `entry`.
     *
     * @type {Map<string, number>}
     */
    this.values = new Map([['entry', 0]])
  }

  /**
   * Store the time since `entry` under `name`, the first time only. Later
   * calls for the same name keep the first value.
   *
   * @param {string} name - A name from `MARKS`.
   * @returns {void}
   */
  take(name) {
    known(name)
    if (!this.values.has(name)) this.values.set(name, Number(clock.mono() - this.origin))
  }

  /**
   * Store a time given in ns since `entry`, replacing any earlier value.
   *
   * @param {string} name - A name from `MARKS`.
   * @param {number} ns - Nanoseconds since `entry`.
   * @returns {void}
   */
  set(name, ns) {
    known(name)
    this.values.set(name, ns)
  }

  /**
   * Read one mark.
   *
   * @param {string} name - A name from `MARKS`.
   * @returns {number|null} Nanoseconds since `entry`, or null when not reached.
   */
  get(name) {
    const value = this.values.get(name)
    return value === undefined ? null : value
  }

  /**
   * Every mark in `MARKS` order, for the `marks_ns` field of a record.
   *
   * @returns {Record<string, number|null>} Plain numbers; null when not reached.
   */
  toJSON() {
    return Object.fromEntries(MARKS.map((name) => [name, this.get(name)]))
  }
}

/**
 * Reject a name that is not a mark, so a typo fails in the tests instead of
 * leaving a mark silently unreached.
 *
 * @param {string} name - Candidate mark name.
 * @returns {void}
 * @throws {TypeError} When `name` is not in `MARKS`.
 */
function known(name) {
  if (!MARKS.includes(name)) throw new TypeError('Unknown mark: ' + name)
}

/**
 * Check the mark order invariant of AC-6: `entry <= worker <= swarm <= join <=
 * seen <= conn <= core <= block <= sync` among the reached marks of that chain,
 * and `swarm <= dht` when both are reached. For an `ok` outcome every chain
 * mark and `dht` must be reached.
 *
 * @param {Record<string, unknown>} marks - Mark name to ns since `entry`;
 *   null or a missing key means not reached.
 * @param {string} [outcome] - The record outcome; `ok` requires every mark.
 * @returns {string|null} Null when the order holds, otherwise `'MARK_ORDER'`.
 */
function checkOrder(marks, outcome) {
  /**
   * Tell whether a mark was reached: null or a missing key means it was not.
   *
   * @param {string} name - Mark name.
   * @returns {boolean} True when the mark holds a value.
   */
  const isReached = (name) => marks[name] !== null && marks[name] !== undefined
  const reached = CHAIN.concat('dht').filter(isReached)
  // A reached mark must be a finite number, or it cannot be ordered.
  if (!reached.every((name) => Number.isFinite(marks[name]))) return MARK_ORDER
  if (outcome === 'ok' && reached.length !== CHAIN.length + 1) return MARK_ORDER
  const chain = CHAIN.filter(isReached).map((name) => Number(marks[name]))
  if (chain.some((ns, i) => i > 0 && chain[i - 1] > ns)) return MARK_ORDER
  if (isReached('dht') && isReached('swarm') && Number(marks.swarm) > Number(marks.dht)) {
    return MARK_ORDER
  }
  return null
}

module.exports = { Marks, checkOrder, CHAIN, MARK_ORDER }
