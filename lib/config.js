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
 * Constants of the measurement. They live here, not in flags (SPEC S5).
 *
 * @module config
 */

/** Version of the record schema (SPEC S5). */
const SCHEMA = 1

/** Time allowed from `join` to `conn` before `timeout_conn`, in ms (D7). */
const T_CONN_MS = 30000

/** Time allowed from `conn` to `sync` before `timeout_sync`, in ms. */
const T_SYNC_MS = 30000

/** Time after which the parent writes an `error` record `WATCHDOG`, in ms. */
const WATCHDOG_MS = 75000

/** Blocks in the payload core (D11). */
const BLOCKS = 256

/** Bytes per payload block (D11). */
const BLOCK_BYTES = 4096

/** Mark names in record order (SPEC S4, S5). `entry` is the mono origin. */
const MARKS = Object.freeze([
  'entry',
  'worker',
  'swarm',
  'join',
  'dht',
  'seen',
  'conn',
  'core',
  'block',
  'sync'
])

/** Metric names in record order, each in ms (SPEC S4, S5). */
const MS = Object.freeze([
  'boot',
  'ttfp',
  'launch_ttfp',
  'bootstrap',
  'discover',
  'connect',
  'first_block',
  'sync'
])

module.exports = {
  SCHEMA,
  T_CONN_MS,
  T_SYNC_MS,
  WATCHDOG_MS,
  BLOCKS,
  BLOCK_BYTES,
  MARKS,
  MS
}
