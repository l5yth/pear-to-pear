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
 * The only module that reads a clock (SPEC S4 "Clocks", AC-25, tripwire T5).
 * `mono` times every duration inside a process; `wall` is used only for the
 * record timestamp and for `boot`, which spans two processes on one host.
 *
 * @module clock
 */

/** bare-hrtime 2.1.2: `bigint()` returns `uv_hrtime()` nanoseconds (F28). */
const hrtime = require('bare-hrtime')

/**
 * Read the monotonic clock.
 *
 * @returns {bigint} Nanoseconds since an arbitrary origin.
 */
function mono() {
  return hrtime.bigint()
}

/**
 * Read the wall clock.
 *
 * @returns {number} Milliseconds since the Unix epoch.
 */
function wall() {
  return Date.now()
}

/**
 * Format a wall-clock time as an ISO 8601 UTC string.
 *
 * @param {number} [ms] - Milliseconds since the Unix epoch; now when omitted.
 * @returns {string} For example `2026-12-03T10:15:42.120Z`.
 */
function iso(ms = wall()) {
  return new Date(ms).toISOString()
}

module.exports = { mono, wall, iso }
