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
const { seed } = require('../lib/seed.js')
const { BLOCKS } = require('../lib/config.js')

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
