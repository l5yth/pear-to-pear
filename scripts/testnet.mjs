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
 * Local DHT for scenario A and the tests (SPEC S5 "Testnet host"): ten
 * HyperDHT nodes on 127.0.0.1. Prints `BOOTSTRAP <host:port,...>` once, then
 * stays up until SIGINT or SIGTERM.
 * Run: `bare scripts/testnet.mjs`
 * @module scripts/testnet
 */

import createTestnet from '@hyperswarm/testnet'
import process from 'bare-process'

/** Number of DHT nodes (SPEC S6 scenario A). */
const SIZE = 10

/** The running local DHT. */
const testnet = await createTestnet(SIZE)
console.log(
  'BOOTSTRAP ' +
    testnet.bootstrap
      .map((/** @type {{host: string, port: number}} */ node) => `${node.host}:${node.port}`)
      .join(',')
)

/**
 * Destroy the nodes, then exit.
 * @returns {Promise<void>}
 */
async function stop() {
  await testnet.destroy()
  Bare.exit(0)
}

process.on('SIGINT', stop)
process.on('SIGTERM', stop)
