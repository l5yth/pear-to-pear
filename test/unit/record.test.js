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
const { build, validate, KEYS } = require('../../lib/record')
const { Marks } = require('../../lib/marks')

// The illustrative record of SPEC S5: marks in ns, boot 96 ms.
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
const SPEC_MS = {
  boot: 96,
  ttfp: 846.6,
  launch_ttfp: 1001,
  bootstrap: 454,
  discover: 701.6,
  connect: 145,
  first_block: 39,
  sync: 225
}
const SPAWN_MS = 1796292942000
const VERSIONS = {
  app: '0.0.0-rc.0',
  bare: 'v1.38.0',
  hyperswarm: '4.17.2',
  hyperdht: '6.35.0',
  hypercore: '11.40.5',
  corestore: '7.16.1',
  'pear-runtime': '1.4.0'
}

/**
 * Input of the SPEC S5 example trial, with overrides.
 *
 * @param {object} [over] - Fields to replace.
 * @returns {object} Builder input.
 */
function input(over = {}) {
  return {
    scenario: 'A-testnet',
    trial: 17,
    commit: 'abc1234',
    outcome: 'ok',
    error: null,
    marks_ns: { ...SPEC_MARKS },
    conn_index: 0,
    path: 'local',
    nat: { firewalled: true, randomized: false },
    updates: false,
    versions: VERSIONS,
    host: { platform: 'linux', arch: 'x64' },
    spawn_ms: SPAWN_MS,
    entry_wall_ms: SPAWN_MS + 96,
    ...over
  }
}

test('AC-24 build gives the keys of SPEC S5 in order and the S4 metrics', (t) => {
  const before = Date.now()
  const r = build(input())
  t.alike(Object.keys(r), [...KEYS])
  t.is(
    KEYS.join(),
    'schema,scenario,trial,ts,commit,outcome,error,marks_ns,ms,conn_index,path,nat,rtt_ms,updates,payload,versions,host'
  )
  t.alike(r.marks_ns, SPEC_MARKS)
  t.is(Object.keys(r.marks_ns).join(), 'entry,worker,swarm,join,dht,seen,conn,core,block,sync')
  t.alike(r.ms, SPEC_MS)
  t.is(
    Object.keys(r.ms).join(),
    'boot,ttfp,launch_ttfp,bootstrap,discover,connect,first_block,sync'
  )
  t.is(r.schema, 1)
  t.is(r.scenario, 'A-testnet')
  t.is(r.trial, 17)
  t.is(r.commit, 'abc1234')
  t.is(r.outcome, 'ok')
  t.is(r.error, null)
  t.is(r.conn_index, 0)
  t.is(r.path, 'local')
  t.alike(r.nat, { firewalled: true, randomized: false })
  t.is(r.rtt_ms, null)
  t.is(r.updates, false)
  t.alike(r.payload, { blocks: 256, bytes: 1048576 })
  t.alike(r.versions, VERSIONS)
  t.is(
    Object.keys(r.versions).join(),
    'app,bare,hyperswarm,hyperdht,hypercore,corestore,pear-runtime'
  )
  t.alike(r.host, { platform: 'linux', arch: 'x64' })
  t.ok(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(r.ts), 'ts ' + r.ts)
  t.ok(Date.parse(r.ts) >= before && Date.parse(r.ts) <= Date.now(), 'ts is the build time')
  t.alike(validate(r), [])
})

test('AC-24 metrics are rounded to 0.1 ms and null when a mark is missing', (t) => {
  const marks = { ...SPEC_MARKS, join: 0, conn: 1240000, seen: null, sync: null, dht: null }
  const r = build(input({ outcome: 'timeout_sync', marks_ns: marks }))
  t.is(r.ms.ttfp, 1.2, '1.24 ms rounds down')
  t.is(build(input({ marks_ns: { ...marks, conn: 1260000 } })).ms.ttfp, 1.3, '1.26 ms rounds up')
  t.is(r.ms.discover, null, 'seen missing')
  t.is(r.ms.connect, null, 'seen missing')
  t.is(r.ms.sync, null, 'sync missing')
  t.is(r.ms.bootstrap, null, 'dht missing')
  t.is(r.ms.first_block, 942.8, '944 ms - 1.24 ms')
  t.is(r.ms.launch_ttfp, 97.2, 'boot 96 ms + conn 1.24 ms')
})

test('AC-24 boot and launch_ttfp need spawn_ms and entry_wall_ms', (t) => {
  const noSpawn = build(input({ spawn_ms: undefined }))
  t.is(noSpawn.ms.boot, null)
  t.is(noSpawn.ms.launch_ttfp, null)
  t.is(noSpawn.ms.ttfp, 846.6, 'mono metrics stay')
  const noEntry = build(input({ entry_wall_ms: 'x' }))
  t.is(noEntry.ms.boot, null)
  const timeout = build(input({ outcome: 'timeout_conn', marks_ns: { ...SPEC_MARKS, conn: null } }))
  t.is(timeout.ms.boot, 96)
  t.is(timeout.ms.launch_ttfp, null, 'no conn')
  t.is(timeout.ms.ttfp, null)
})

test('AC-6 an ok outcome with disordered marks becomes error MARK_ORDER', (t) => {
  const swapped = build(input({ marks_ns: { ...SPEC_MARKS, seen: 950000000 } }))
  t.is(swapped.outcome, 'error')
  t.is(swapped.error, 'MARK_ORDER')
  t.alike(validate(swapped), [])
  const dhtFirst = build(input({ marks_ns: { ...SPEC_MARKS, dht: 1 } }))
  t.is(dhtFirst.error, 'MARK_ORDER')
  const missing = build(input({ marks_ns: { ...SPEC_MARKS, sync: null } }))
  t.is(missing.outcome, 'error')
  t.is(missing.error, 'MARK_ORDER', 'ok without sync')
  t.is(build(input()).outcome, 'ok', 'the ordered timeline stays ok')
})

test('AC-24 error is an upper-case code for error outcomes and null otherwise', (t) => {
  t.is(build(input({ outcome: 'error', error: 'WATCHDOG' })).error, 'WATCHDOG')
  t.is(build(input({ outcome: 'error', error: 'timed out' })).error, 'UNKNOWN')
  t.is(build(input({ outcome: 'error', error: undefined })).error, 'UNKNOWN')
  const timeout = build(input({ outcome: 'timeout_conn', error: 'WATCHDOG' }))
  t.is(timeout.outcome, 'timeout_conn')
  t.is(timeout.error, null)
  const bad = build(input({ outcome: 'success' }))
  t.is(bad.outcome, 'error')
  t.is(bad.error, 'BAD_OUTCOME')
})

test('AC-24 marks_ns are plain numbers from a Marks instance or bigints', (t) => {
  const marks = new Marks(0n)
  marks.set('worker', 41000000)
  const r = build(input({ outcome: 'timeout_conn', marks_ns: marks }))
  t.is(r.marks_ns.entry, 0)
  t.is(r.marks_ns.worker, 41000000)
  t.is(r.marks_ns.conn, null)
  const big = build(input({ marks_ns: { ...SPEC_MARKS, conn: 905000000n, extra: 5 } }))
  t.is(big.marks_ns.conn, 905000000)
  t.is(typeof big.marks_ns.conn, 'number')
  t.absent('extra' in big.marks_ns)
  t.is(build(input({ marks_ns: 'nonsense' })).marks_ns.entry, null)
  t.is(build(input({ marks_ns: { ...SPEC_MARKS, seen: '1' } })).marks_ns.seen, null)
  t.ok(JSON.stringify(big).length > 0, 'serialises without a bigint')
})

test('AC-24 path and conn_index are null without conn, rtt_ms always null', (t) => {
  const none = { ...SPEC_MARKS, conn: null, core: null, block: null, sync: null }
  const r = build(input({ outcome: 'timeout_conn', marks_ns: none, path: 'lan', conn_index: 2 }))
  t.is(r.path, null)
  t.is(r.conn_index, null)
  t.is(build(input({ path: 'relayed' })).path, 'unknown', 'not a schema 1 class')
  t.is(build(input({ path: undefined })).path, 'unknown')
  t.is(build(input({ path: 'lan', conn_index: 3 })).path, 'lan')
  t.is(build(input({ conn_index: 3 })).conn_index, 3)
  t.is(build(input({ conn_index: -1 })).conn_index, null)
  t.is(build(input({ conn_index: 1.5 })).conn_index, null)
  t.is(build(input({ rtt_ms: 12.5 })).rtt_ms, null, 'D20')
})

test('AC-24 nat, updates, payload, versions and host are checked field by field', (t) => {
  const r = build(
    input({
      nat: { firewalled: 'yes', randomized: true },
      updates: 'false',
      payload: { blocks: 64, bytes: -1 },
      versions: { app: '1.2.3.4', bare: '', hyperswarm: 'v4.17.2+build.1', hyperdht: 6 },
      host: { platform: 'beos', arch: 'arm64' }
    })
  )
  t.alike(r.nat, { firewalled: null, randomized: true })
  t.is(r.updates, null)
  t.alike(r.payload, { blocks: 64, bytes: null })
  t.alike(r.versions, {
    app: null,
    bare: '',
    hyperswarm: 'v4.17.2+build.1',
    hyperdht: null,
    hypercore: null,
    corestore: null,
    'pear-runtime': null
  })
  t.alike(r.host, { platform: null, arch: 'arm64' })
  const empty = build({})
  t.is(empty.outcome, 'error')
  t.is(empty.error, 'BAD_OUTCOME')
  t.alike(empty.nat, { firewalled: null, randomized: null })
  t.alike(empty.payload, { blocks: 256, bytes: 1048576 })
  t.alike(Object.keys(empty), [...KEYS])
  t.is(build(null).schema, 1, 'a missing input still yields a record')
})

test('AC-8 a poisoned input leaves no address, port, host name, path or user in the record', (t) => {
  const ipv4 = '203.0.113.7'
  const ipv6 = '2001:db8::7'
  const port = 49737
  const hostname = 'probe-host.example.org'
  const home = '/home/alice/.cache/pear'
  const user = 'alice'
  const poisoned = input({
    scenario: hostname,
    commit: user,
    outcome: 'error',
    error: 'connect ' + ipv4 + ':' + port,
    path: home,
    marks_ns: { ...SPEC_MARKS, remoteHost: ipv4 },
    nat: { firewalled: true, randomized: false, host: ipv4, port },
    payload: { blocks: 256, bytes: 1048576, dir: home },
    versions: { app: ipv4, bare: ipv6, hyperswarm: hostname, hyperdht: home, hypercore: user },
    host: { platform: hostname, arch: user, hostname, homedir: home, username: user },
    remoteHost: ipv4,
    remotePort: port,
    remoteAddress: ipv4 + ':' + port,
    localAddress: '[' + ipv6 + ']:' + port,
    storage: home,
    user,
    rtt_ms: port
  })
  const json = JSON.stringify(build(poisoned))
  for (const needle of [ipv4, ipv6, String(port), hostname, 'example.org', home, '/home/', user]) {
    t.absent(json.includes(needle), 'no ' + needle)
  }
  // The address patterns of tripwire T8.
  t.absent(/([0-9]{1,3}\.){3}[0-9]{1,3}/.test(json), 'no IPv4 pattern')
  t.absent(/([0-9a-fA-F]{1,4}:){3,}[0-9a-fA-F]{1,4}/.test(json), 'no IPv6 pattern')
  t.absent(/\/home\/|\/Users\/|\/root\//.test(json), 'no home path')
  const r = JSON.parse(json)
  t.is(r.error, 'UNKNOWN')
  t.is(r.path, 'unknown')
  t.is(r.scenario, null)
  t.alike(Object.keys(r), [...KEYS], 'only schema keys')
})

test('AC-24 validate names each schema problem', (t) => {
  const good = build(input())
  /**
   * Validate a mutated copy of the good record.
   *
   * @param {(r: any) => void} mutate - Change applied to the copy.
   * @returns {string[]} The problems.
   */
  const problems = (mutate) => {
    const r = JSON.parse(JSON.stringify(good))
    mutate(r)
    return validate(r)
  }
  t.alike(validate(good), [])
  t.alike(
    problems((r) => delete r.host),
    ['keys', 'host']
  )
  t.alike(
    problems((r) => {
      delete r.schema
      r.schema = 1
    }),
    ['keys']
  )
  t.alike(
    problems((r) => (r.marks_ns.seen = '760000000')),
    ['marks_ns', 'order']
  )
  t.alike(
    problems((r) => delete r.marks_ns.sync),
    ['marks_ns', 'order']
  )
  t.alike(
    problems((r) => (r.ms.ttfp = 'fast')),
    ['ms']
  )
  t.alike(
    problems((r) => (r.schema = 2)),
    ['schema']
  )
  t.alike(
    problems((r) => (r.scenario = 'a/b')),
    ['scenario']
  )
  t.alike(
    problems((r) => (r.trial = 0)),
    ['trial']
  )
  t.alike(
    problems((r) => (r.ts = 'yesterday')),
    ['ts']
  )
  t.alike(
    problems((r) => (r.commit = 'HEAD')),
    ['commit']
  )
  t.alike(
    problems((r) => (r.outcome = 'fine')),
    ['outcome']
  )
  t.alike(
    problems((r) => (r.error = 'MARK_ORDER')),
    ['error']
  )
  t.alike(
    problems((r) => (r.outcome = 'error')),
    ['error']
  )
  t.alike(
    problems((r) => (r.marks_ns.conn = 1)),
    ['order']
  )
  t.alike(
    problems((r) => (r.conn_index = null)),
    ['conn_index']
  )
  t.alike(
    problems((r) => (r.path = null)),
    ['path']
  )
  t.alike(
    problems((r) => {
      r.marks_ns.conn = null
      r.outcome = 'timeout_conn'
    }),
    ['conn_index', 'path']
  )
  t.alike(
    problems((r) => (r.nat.firewalled = 'yes')),
    ['nat']
  )
  t.alike(
    problems((r) => (r.rtt_ms = 1)),
    ['rtt_ms']
  )
  t.alike(
    problems((r) => (r.updates = null)),
    ['updates']
  )
  t.alike(
    problems((r) => (r.payload.blocks = 1.5)),
    ['payload']
  )
  t.alike(
    problems((r) => delete r.versions.bare),
    ['versions']
  )
  t.alike(
    problems((r) => (r.host = { arch: 'x64', platform: 'linux' })),
    ['host']
  )
  t.alike(validate(null), [
    'keys',
    'marks_ns',
    'ms',
    'schema',
    'scenario',
    'trial',
    'ts',
    'commit',
    'outcome',
    'error',
    'conn_index',
    'path',
    'nat',
    'rtt_ms',
    'updates',
    'payload',
    'versions',
    'host'
  ])
})
