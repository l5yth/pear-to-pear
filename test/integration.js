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

// Integration tests: a ten-node testnet, real Hyperswarm, HyperDHT, Corestore
// and Hypercore over loopback sockets, no mocks (SPEC S13, WP3).

const test = require('brittle')
const createTestnet = require('@hyperswarm/testnet')
const Hyperswarm = require('hyperswarm')
const Corestore = require('corestore')
const fs = require('bare-fs')
const os = require('bare-os')
const path = require('bare-path')
const { seed, block } = require('../lib/seed.js')
const { probe } = require('../lib/probe.js')
const { Marks } = require('../lib/marks.js')
const clock = require('../lib/clock.js')
const record = require('../lib/record.js')
const { BLOCKS } = require('../lib/config.js')

test('AC-3 one process: testnet, seeder and probe over loopback reach ok', async (t) => {
  const testnet = await createTestnet(10)
  const seedDir = fs.mkdtempSync(path.join(os.tmpdir(), 'p2p-seed-'))
  const probeDir = fs.mkdtempSync(path.join(os.tmpdir(), 'p2p-probe-'))
  const seedStore = new Corestore(seedDir)
  const probeStore = new Corestore(probeDir)
  const seedSwarm = new Hyperswarm({ bootstrap: testnet.bootstrap })
  seedSwarm.on('connection', (conn) => seedStore.replicate(conn))
  /** @type {any} */
  let probeSwarm = null
  t.teardown(async () => {
    if (probeSwarm !== null) await probeSwarm.destroy()
    await seedSwarm.destroy()
    await probeStore.close()
    await seedStore.close()
    await testnet.destroy()
    fs.rmSync(seedDir, { recursive: true, force: true })
    fs.rmSync(probeDir, { recursive: true, force: true })
  })

  const ready = []
  const payload = await seed({ swarm: seedSwarm, store: seedStore, send: (m) => ready.push(m) })
  t.is(ready.length, 1, 'the seeder is ready')

  // The probe side as the worker builds it: entry, worker, swarm, then the
  // role in the same tick (SPEC S4, S5).
  const entry = clock.mono()
  const marks = new Marks(entry)
  marks.set('worker', Number(clock.mono() - entry))
  probeSwarm = new Hyperswarm({ bootstrap: testnet.bootstrap })
  marks.take('swarm')
  const messages = []
  const trial = probe({
    swarm: probeSwarm,
    store: probeStore,
    config: {
      target: payload.key.toString('hex'),
      entry: entry.toString(),
      bootstrap: testnet.bootstrap.map((node) => `${node.host}:${node.port}`),
      updates: false,
      version: '0.0.0-test'
    },
    marks,
    send: (m) => messages.push(m)
  })
  // Replication registers after the role, as in the worker (E-030).
  probeSwarm.on('connection', (conn) => probeStore.replicate(conn))
  await trial.finished

  t.is(messages.length, 1, 'exactly one record message')
  t.ok(messages[0].startsWith('ttfp:record '), 'a ttfp:record message')
  const facts = JSON.parse(messages[0].slice('ttfp:record '.length))
  const rec = record.build({ ...facts, scenario: 'test-inproc', trial: 1, commit: '0000000' })
  t.alike(record.validate(rec), [], 'the record passes the schema')
  t.is(rec.outcome, 'ok', 'the trial is ok')
  t.ok(rec.marks_ns.join - rec.marks_ns.swarm <= 5e6, 'AC-5 join within 5 ms of swarm')
  t.is(rec.conn_index, 0, 'AC-7 the first connection is the topic peer')
  t.is(rec.path, 'local', 'a testnet path is local')
  t.is(rec.rtt_ms, null, 'rtt_ms is null (D20)')
  t.is(rec.payload.bytes, BLOCKS * block(0).length, 'the full payload')

  // The probe replicated the seeder's deterministic bytes.
  const core = probeStore.get({ key: payload.key })
  await core.ready()
  t.alike(await core.get(BLOCKS - 1), block(BLOCKS - 1), 'the last block matches the seeder')
})

test('AC-2 ttfp:ready is sent only after the announce flushed', async (t) => {
  const testnet = await createTestnet(10)
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'p2p-seed-'))
  const store = new Corestore(dir)
  const swarm = new Hyperswarm({ bootstrap: testnet.bootstrap })
  const client = new Hyperswarm({ bootstrap: testnet.bootstrap })
  swarm.on('connection', (conn) => store.replicate(conn))
  t.teardown(async () => {
    await client.destroy()
    await swarm.destroy()
    await store.close()
    await testnet.destroy()
    fs.rmSync(dir, { recursive: true, force: true })
  })

  // Observe the real PeerDiscovery from outside seed.js (E-017): record when
  // its flushed() settles. The wrapper only watches; the swarm is unchanged.
  const order = []
  const join = swarm.join.bind(swarm)
  swarm.join = (topic, opts) => {
    const discovery = join(topic, opts)
    discovery.flushed().then(() => order.push('flushed'))
    return discovery
  }
  const sent = []
  const core = await seed({
    swarm,
    store,
    send: (message) => {
      order.push('sent')
      sent.push(message)
    }
  })

  t.is(sent.length, 1, 'exactly one message')
  t.ok(
    /^ttfp:ready [0-9a-f]{64} firewalled=(true|false) randomized=(true|false)$/.test(sent[0]),
    'message carries the key and the NAT class only'
  )
  t.is(sent[0].split(' ')[1], core.key.toString('hex'), 'the key is the payload core key')
  t.alike(order, ['flushed', 'sent'], 'ready was sent only after the announce flushed')
  t.is(core.length, BLOCKS, 'the payload holds BLOCKS blocks')

  // Functional check: a new client on the testnet reaches the seeder at once.
  const reached = new Promise((resolve) => {
    client.once('connection', (conn) => resolve(conn.remotePublicKey))
  })
  client.join(core.discoveryKey, { client: true, server: false })
  t.alike(await reached, swarm.keyPair.publicKey, 'a client reaches the seeder')
})
