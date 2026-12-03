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
const config = require('../../lib/config')

test('AC-30 config holds the D7 and D11 constants', (t) => {
  t.is(config.SCHEMA, 1)
  t.is(config.T_CONN_MS, 30000)
  t.is(config.T_SYNC_MS, 30000)
  t.is(config.WATCHDOG_MS, 75000)
  t.is(config.BLOCKS, 256)
  t.is(config.BLOCK_BYTES, 4096)
  t.alike(Object.keys(config), [
    'SCHEMA',
    'T_CONN_MS',
    'T_SYNC_MS',
    'WATCHDOG_MS',
    'BLOCKS',
    'BLOCK_BYTES',
    'MARKS',
    'MS'
  ])
})

test('AC-24 config lists marks and metrics in record order, frozen', (t) => {
  t.alike(
    [...config.MARKS],
    ['entry', 'worker', 'swarm', 'join', 'dht', 'seen', 'conn', 'core', 'block', 'sync']
  )
  t.alike(
    [...config.MS],
    ['boot', 'ttfp', 'launch_ttfp', 'bootstrap', 'discover', 'connect', 'first_block', 'sync']
  )
  t.ok(Object.isFrozen(config.MARKS), 'MARKS cannot be reordered at run time')
  t.ok(Object.isFrozen(config.MS), 'MS cannot be reordered at run time')
})
