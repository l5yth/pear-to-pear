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
const clock = require('../../lib/clock')
const { Marks, checkOrder, CHAIN, MARK_ORDER } = require('../../lib/marks')

// The illustrative timeline of SPEC S5, in ns since entry.
const SPEC_MARKS = {
  entry: 0,
  worker: 41000000,
  swarm: 58000000,
  join: 58400000,
  dht: 512000000,
  seen: 760000000,
  conn: 905000000,
  core: 921000000,
  block: 944000000,
  sync: 1130000000
}

test('AC-6 take stores ns since origin the first time and ignores later calls', async (t) => {
  // An origin 2 ms in the past puts the first take at 2 ms or more.
  const marks = new Marks(clock.mono() - 2000000n)
  marks.take('worker')
  const first = marks.get('worker')
  t.is(typeof first, 'number')
  t.ok(first >= 2000000 && first < 1000000000, 'worker ' + first + ' ns in [2 ms, 1 s)')
  await new Promise((resolve) => setTimeout(resolve, 5))
  marks.take('worker')
  t.is(marks.get('worker'), first, 'a second take keeps the first value')
  marks.take('swarm')
  t.ok(marks.get('swarm') >= first + 4000000, 'a later mark is later by the 5 ms timer')
})

test('AC-6 set replaces a value, get returns null for an unreached mark', (t) => {
  const marks = new Marks(0n)
  t.is(marks.get('conn'), null)
  marks.set('conn', 5)
  marks.set('conn', 7)
  t.is(marks.get('conn'), 7)
  t.is(marks.get('entry'), 0, 'entry is the origin')
})

test('AC-24 toJSON lists every mark in order, entry 0, unreached null', (t) => {
  const marks = new Marks(0n)
  marks.set('worker', 41000000)
  marks.set('dht', 512000000)
  t.alike(marks.toJSON(), {
    entry: 0,
    worker: 41000000,
    swarm: null,
    join: null,
    dht: 512000000,
    seen: null,
    conn: null,
    core: null,
    block: null,
    sync: null
  })
  t.is(Object.keys(marks.toJSON()).join(), 'entry,worker,swarm,join,dht,seen,conn,core,block,sync')
})

test('AC-6 an unknown mark name throws instead of staying unreached', async (t) => {
  const marks = new Marks(0n)
  await t.exception.all(() => marks.take('con'), /Unknown mark: con/)
  await t.exception.all(() => marks.set('bogus', 1), /Unknown mark: bogus/)
})

test('AC-6 checkOrder accepts the SPEC timeline and equal neighbours', (t) => {
  t.is(checkOrder(SPEC_MARKS, 'ok'), null)
  t.is(checkOrder({ ...SPEC_MARKS, join: SPEC_MARKS.swarm, dht: SPEC_MARKS.swarm }, 'ok'), null)
  t.alike(CHAIN, ['entry', 'worker', 'swarm', 'join', 'seen', 'conn', 'core', 'block', 'sync'])
})

test('AC-6 checkOrder rejects every swapped pair of the chain', (t) => {
  for (let i = 1; i < CHAIN.length; i++) {
    const marks = { ...SPEC_MARKS }
    marks[CHAIN[i]] = SPEC_MARKS[CHAIN[i - 1]] - 1
    t.is(checkOrder(marks), MARK_ORDER, CHAIN[i] + ' before ' + CHAIN[i - 1])
  }
})

test('AC-6 checkOrder rejects dht before swarm', (t) => {
  t.is(checkOrder({ ...SPEC_MARKS, dht: SPEC_MARKS.swarm - 1 }), MARK_ORDER)
  t.is(checkOrder({ ...SPEC_MARKS, dht: SPEC_MARKS.swarm - 1 }, 'ok'), MARK_ORDER)
})

test('AC-6 checkOrder orders only the reached marks unless the outcome is ok', (t) => {
  const partial = { entry: 0, worker: 10, swarm: 20, join: 20, dht: null, seen: null, conn: null }
  t.is(checkOrder(partial, 'timeout_conn'), null)
  t.is(checkOrder(partial), null)
  // swarm unreached: worker and join are still compared.
  t.is(checkOrder({ entry: 0, worker: 30, swarm: null, join: 20 }), MARK_ORDER)
  // dht reached without swarm: nothing to compare it with.
  t.is(checkOrder({ entry: 0, swarm: null, dht: 5 }), null)
})

test('AC-6 checkOrder requires every chain mark and dht for ok', (t) => {
  for (const name of [...CHAIN, 'dht']) {
    t.is(checkOrder({ ...SPEC_MARKS, [name]: null }, 'ok'), MARK_ORDER, name + ' missing')
  }
  const { block, ...noBlockKey } = SPEC_MARKS
  t.is(checkOrder(noBlockKey, 'ok'), MARK_ORDER, 'a missing key counts as unreached')
  t.is(block, 944000000)
})

test('AC-6 checkOrder rejects a reached mark that is not a finite number', (t) => {
  t.is(checkOrder({ ...SPEC_MARKS, conn: NaN }), MARK_ORDER)
  t.is(checkOrder({ ...SPEC_MARKS, conn: '905000000' }), MARK_ORDER)
  t.is(checkOrder({ ...SPEC_MARKS, dht: Infinity }), MARK_ORDER)
})
