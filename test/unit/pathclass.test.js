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
const { classify, isLan, CLASSES } = require('../../lib/pathclass')

const ZERO = { open: 0, consistent: 0, random: 0 }
const PUBLIC = '203.0.113.7'

test('AC-26 a local testnet scenario gives local, before any other rule', (t) => {
  t.is(classify({ local: true }), 'local')
  t.is(
    classify({ local: true, remoteHost: '192.168.1.5', before: ZERO, after: { ...ZERO, open: 1 } }),
    'local'
  )
})

test('AC-26 a private or loopback IPv4 remote gives lan', (t) => {
  for (const host of ['10.1.2.3', '127.0.0.1', '172.16.0.1', '172.31.255.255', '192.168.1.5']) {
    t.is(classify({ remoteHost: host, before: ZERO, after: { ...ZERO, open: 1 } }), 'lan', host)
  }
})

test('AC-26 a public IPv4 remote is not lan', (t) => {
  for (const host of ['172.15.0.1', '172.32.0.1', '192.169.0.1', '11.0.0.1', PUBLIC]) {
    t.is(isLan(host), false, host)
    t.is(classify({ remoteHost: host, before: ZERO, after: ZERO }), 'unknown', host)
  }
})

test('AC-26 a private or loopback IPv6 remote gives lan', (t) => {
  for (const host of [
    '::1',
    '0:0:0:0:0:0:0:1',
    'fd12:3456::1',
    'FC00::1',
    '::ffff:192.168.1.5',
    '::ffff:c0a8:105',
    'fd00::1%eth0'
  ]) {
    t.is(classify({ remoteHost: host }), 'lan', host)
  }
})

test('AC-26 public, link-local or malformed hosts are not lan', (t) => {
  for (const host of [
    '2001:db8::1',
    'fe80::1%eth0',
    '::ffff:8.8.8.8',
    '::',
    '::ffff:999.1.1.1',
    '999.1.1.1',
    '1::2::3',
    '1:2:3:4:5:6:7',
    '1:2:3:4:5:6:7::8',
    '::gggg',
    '10.0.0.1:49737',
    'host.local',
    ''
  ]) {
    t.is(isLan(host), false, host)
  }
  t.is(isLan(undefined), false)
  t.is(isLan(167772161), false, 'a number is not an address')
})

test('AC-26 a rise of punches.open gives open', (t) => {
  t.is(classify({ remoteHost: PUBLIC, before: ZERO, after: { ...ZERO, open: 1 } }), 'open')
  // open wins over a simultaneous punched rise (first match wins).
  t.is(classify({ before: ZERO, after: { open: 2, consistent: 1, random: 1 } }), 'open')
})

test('AC-26 a rise of punches.consistent or punches.random gives punched', (t) => {
  t.is(classify({ remoteHost: PUBLIC, before: ZERO, after: { ...ZERO, consistent: 1 } }), 'punched')
  t.is(classify({ remoteHost: PUBLIC, before: ZERO, after: { ...ZERO, random: 1 } }), 'punched')
  t.is(
    classify({
      before: { open: 3, consistent: 1, random: 0 },
      after: { open: 3, consistent: 2, random: 0 }
    }),
    'punched'
  )
})

test('AC-26 no rise or missing stats.punches gives unknown', (t) => {
  const after = { open: 1, consistent: 1, random: 1 }
  t.is(classify({ remoteHost: PUBLIC, before: after, after }), 'unknown', 'no rise')
  t.is(classify({ remoteHost: PUBLIC, before: undefined, after }), 'unknown', 'no before')
  t.is(classify({ remoteHost: PUBLIC, before: ZERO }), 'unknown', 'no after')
  t.is(classify({ before: null, after }), 'unknown', 'null before')
  t.is(classify({ before: { open: 0, consistent: 0 }, after }), 'unknown', 'no random counter')
  t.is(classify({ before: ZERO, after: { ...after, open: '2' } }), 'unknown', 'not a number')
  t.is(classify({}), 'unknown')
})

test('AC-26 the result is a class name, never the address', (t) => {
  for (const remoteHost of ['192.168.1.5', PUBLIC, 'fd12:3456::1']) {
    const result = classify({ remoteHost, before: ZERO, after: { ...ZERO, random: 1 } })
    t.ok(CLASSES.includes(result), result + ' is a class')
    t.absent(result.includes(remoteHost), 'no address in ' + result)
  }
  t.alike([...CLASSES], ['local', 'lan', 'open', 'punched', 'unknown'])
})
