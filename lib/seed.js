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
 * Seeder role: writes the payload core once and serves it (SPEC S5 "Seeder").
 * @module lib/seed
 */

const { BLOCKS, BLOCK_BYTES } = require('./config.js')

/**
 * Writes one message to the parent over the worker pipe.
 * @callback Send
 * @param {string} message The message.
 * @returns {void}
 */

/**
 * Deterministic payload block: byte j of block i is (i * 31 + j) mod 256, so
 * every seeder writes the same bytes.
 * @param {number} i Block index, 0 to BLOCKS - 1.
 * @returns {Buffer} BLOCK_BYTES bytes.
 */
function block(i) {
  const bytes = Buffer.alloc(BLOCK_BYTES)
  for (let j = 0; j < BLOCK_BYTES; j++) bytes[j] = (i * 31 + j) & 0xff
  return bytes
}

/**
 * Open the payload core, append BLOCKS blocks on first start, announce it on
 * its discovery key as a server, and send `ttfp:ready <key> <NAT class>` only
 * after the announce has flushed (AC-2).
 *
 * The worker owns `swarm` and `store`; this function constructs neither and
 * relies on the worker's single `store.replicate` registration (D2, D3).
 * @param {object} ctx Role context from the worker.
 * @param {any} ctx.swarm The worker's Hyperswarm.
 * @param {any} ctx.store The worker's Corestore.
 * @param {Send} ctx.send Writes one message to the parent.
 * @returns {Promise<any>} The ready payload core.
 */
async function seed({ swarm, store, send }) {
  const core = store.namespace('ttfp').get({ name: 'payload' })
  await core.ready()
  if (core.length === 0) {
    const blocks = []
    for (let i = 0; i < BLOCKS; i++) blocks.push(block(i))
    await core.append(blocks)
  }
  const discovery = swarm.join(core.discoveryKey, { server: true, client: false })
  await discovery.flushed()
  // NAT class only, never the address (SPEC S5 "Seed", F14).
  const nat = `firewalled=${swarm.dht.firewalled} randomized=${swarm.dht.randomized}`
  send(`ttfp:ready ${core.key.toString('hex')} ${nat}`)
  return core
}

module.exports = { seed, block }
