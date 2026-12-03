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
 * Path class of the first topic connection (SPEC S5 "Path class", AC-26).
 * The remote address is classified here and never returned.
 *
 * @module pathclass
 */

/** Path classes in report order (SPEC S5). */
const CLASSES = Object.freeze(['local', 'lan', 'open', 'punched', 'unknown'])

/**
 * Snapshot of `swarm.dht.stats.punches` (F16).
 *
 * @typedef {object} Punches
 * @property {number} open - Punches to a remote with an open firewall.
 * @property {number} consistent - Punches to a consistent NAT.
 * @property {number} random - Punches to a randomized NAT.
 */

/**
 * Inputs of {@link classify}.
 *
 * @typedef {object} PathInput
 * @property {boolean} [local] - True when the scenario uses a local testnet.
 * @property {unknown} [remoteHost] - `conn.rawStream.remoteHost` (F18).
 * @property {unknown} [before] - Punches snapshot taken at `join`.
 * @property {unknown} [after] - Punches snapshot taken at `conn`.
 */

/**
 * Classify the path of a connection; the first matching rule wins.
 *
 * @param {PathInput} input - Scenario flag, remote host and punch counters.
 * @returns {string} One of `CLASSES`; never the address.
 */
function classify({ local, remoteHost, before, after }) {
  if (local === true) return 'local'
  if (isLan(remoteHost)) return 'lan'
  const from = punches(before)
  const to = punches(after)
  // Missing counters (no `stats.punches` at the locked version) give unknown.
  if (from === null || to === null) return 'unknown'
  if (to.open > from.open) return 'open'
  if (to.consistent > from.consistent || to.random > from.random) return 'punched'
  return 'unknown'
}

/**
 * Read a complete punches snapshot.
 *
 * @param {unknown} value - Candidate snapshot.
 * @returns {Punches|null} The snapshot when `open`, `consistent` and `random`
 *   are numbers, otherwise null.
 */
function punches(value) {
  if (typeof value !== 'object' || value === null) return null
  const p = /** @type {Record<string, unknown>} */ (value)
  const complete = ['open', 'consistent', 'random'].every((key) => typeof p[key] === 'number')
  return complete ? /** @type {Punches} */ (value) : null
}

/**
 * Tell whether a remote host is a private or loopback IPv4 or IPv6 address.
 *
 * @param {unknown} host - Remote host as reported by the UDX stream.
 * @returns {boolean} True for 10/8, 172.16/12, 192.168/16, 127/8, ::1,
 *   fc00::/7 and IPv4-mapped forms of the IPv4 ranges.
 */
function isLan(host) {
  if (typeof host !== 'string') return false
  const v4 = parse4(host)
  if (v4 !== null) return isLan4(v4)
  const v6 = parse6(host)
  if (v6 === null) return false
  const loopback = v6.slice(0, 7).every((h) => h === 0) && v6[7] === 1
  const uniqueLocal = (v6[0] & 0xfe00) === 0xfc00
  const mapped = v6.slice(0, 5).every((h) => h === 0) && v6[5] === 0xffff
  return loopback || uniqueLocal || (mapped && isLan4([v6[6] >> 8, v6[6] & 0xff]))
}

/**
 * Tell whether IPv4 octets lie in a private or loopback range.
 *
 * @param {number[]} octets - At least the first two octets.
 * @returns {boolean} True for 10/8, 127/8, 172.16/12 and 192.168/16.
 */
function isLan4([a, b]) {
  return a === 10 || a === 127 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)
}

/**
 * Parse a dotted-quad IPv4 address.
 *
 * @param {string} text - Candidate address.
 * @returns {number[]|null} Four octets, or null when `text` is not IPv4.
 */
function parse4(text) {
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(text)
  if (match === null) return null
  const octets = match.slice(1).map(Number)
  return octets.every((o) => o <= 255) ? octets : null
}

/**
 * Parse an IPv6 address, with `::` compression, an embedded IPv4 tail or a
 * zone index.
 *
 * @param {string} text - Candidate address.
 * @returns {number[]|null} Eight 16-bit groups, or null when `text` is not IPv6.
 */
function parse6(text) {
  let s = text.toLowerCase().replace(/%.*$/, '')
  // Rewrite an embedded IPv4 tail, as in ::ffff:192.168.1.5, as two groups.
  const tail = /^(.*:)(\d+\.\d+\.\d+\.\d+)$/.exec(s)
  if (tail !== null) {
    const v4 = parse4(tail[2])
    if (v4 === null) return null
    s = tail[1] + ((v4[0] << 8) | v4[1]).toString(16) + ':' + ((v4[2] << 8) | v4[3]).toString(16)
  }
  const halves = s.split('::')
  if (halves.length > 2) return null
  const left = halves[0] === '' ? [] : halves[0].split(':')
  const right = halves.length === 2 && halves[1] !== '' ? halves[1].split(':') : []
  const gap = 8 - left.length - right.length
  // Without `::` there must be eight groups; with it, at least one is elided.
  if (halves.length === 1 ? gap !== 0 : gap < 1) return null
  const groups = left.concat(Array(halves.length === 2 ? gap : 0).fill('0'), right)
  if (!groups.every((g) => /^[0-9a-f]{1,4}$/.test(g))) return null
  return groups.map((g) => parseInt(g, 16))
}

module.exports = { classify, isLan, CLASSES }
