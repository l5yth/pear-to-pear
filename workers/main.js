// SPDX-FileCopyrightText: 2026-2027 Afri Blanck (@l5yth)
// SPDX-FileCopyrightText: Holepunch Inc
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

// First statement: the `worker` mark (SPEC S4); only lib/clock.js reads a clock.
const workerNs = require('../lib/clock.js').mono()

const PearRuntime = require('pear-runtime') // pear-runtime on desktop; pear-mobile on mobile
const Hyperswarm = require('hyperswarm')
const Corestore = require('corestore')
const goodbye = require('graceful-goodbye')
const FramedStream = require('framed-stream')
const path = require('bare-path')
const dir = require('bare-storage')
const { isBareKit } = require('which-runtime')
const { Marks } = require('../lib/marks.js')
const { seed } = require('../lib/seed.js')
const { probe, codeOf } = require('../lib/probe.js')

// mobile doesn't have the executable path (argv[0])
// and the worker entry path (argv[1]) in the workers argv‘s
// ... to reuse the same worker in all platforms this logic is needed
const argv = (index) => Bare.argv[index + (isBareKit ? 0 : 2)]

const updaterConfig = {
  updates: argv(0) !== 'false',
  version: argv(1),
  upgrade: argv(2),
  name: argv(3),
  dir: argv(4) || dir.persistent(), // argv[4] is undefined in mobile
  app: argv(5) // argv[5] is undefined in mobile
}

// pear-to-pear configuration: the seventh positional, a JSON string (SPEC S5).
// Absent on mobile and without --role, where the worker acts as the template.
const config = JSON.parse(argv(6) || '{}')
const origin = config.entry ? BigInt(config.entry) : workerNs
const marks = new Marks(origin)
marks.set('worker', Number(workerNs - origin))

const pipe = new FramedStream(Bare.IPC)

// An uncaught error in this thread would end the whole process without a
// record (API gap G-1). For a probe, listeners registered before the store and
// the swarm exist turn any such error, constructors included, into one error
// record (E-015); once the trial runs, the trial sends it.
let trial = null
if (config.role === 'probe') {
  const fail = (err) => {
    if (trial !== null) return trial.fail(err)
    trial = { fail: () => {} }
    const facts = { outcome: 'error', error: codeOf(err), marks_ns: marks.toJSON() }
    pipe.write('ttfp:record ' + JSON.stringify(facts))
  }
  Bare.on('uncaughtException', fail)
  Bare.on('unhandledRejection', fail)
}

const store = new Corestore(path.join(updaterConfig.dir, 'pear-runtime', 'corestore'))
const swarm = new Hyperswarm(config.bootstrap ? { bootstrap: config.bootstrap } : {})
marks.take('swarm')

// The role starts in the tick the swarm was built in, before PearRuntime, so
// the probe joins its topic before any await (SPEC S4 `join`, AC-5).
const role = { swarm, store, config, marks, send: (message) => pipe.write(message) }
if (config.role === 'seed') seed(role)
if (config.role === 'probe') trial = probe(role)

// One replication handler for every connection, with or without updates (D3).
// Registered after the role in the same tick, so the probe's own listener
// runs first and stamps conn on the connection event itself (SPEC S4, E-030).
swarm.on('connection', (connection) => store.replicate(connection))

const pear = new PearRuntime({ ...updaterConfig, swarm, store })

pear.updater.on('error', (err) => pipe.write('updater-error ' + err.message))

if (updaterConfig.updates !== false) {
  swarm.join(pear.updater.drive.core.discoveryKey, {
    client: true,
    server: false
  })
}

// An append on the app's drive doesn't check for an update straight away: the
// updater defers it by a random delay of up to an hour (see PearRuntimeUpdater)
// so that a released fleet doesn't hit the seeder all at once. Forward the
// delay so the app can say it is waiting rather than look inert — without it,
// a staged update is indistinguishable from a broken updater for up to an hour.
pear.updater.on('update-scheduled', (delay) => pipe.write('update-scheduled ' + delay))
pear.updater.on('updating', () => pipe.write('updating'))
pear.updater.on('updated', () => pipe.write('updated'))
pear.on('minver-required', () => pipe.write('minver-required')) // for mobile store update notification

goodbye(async () => {
  await swarm.destroy()
  await pear.close()
  await store.close()
})

pipe.on('data', async (data) => {
  const message = data.toString()
  if (message !== 'pear:applyUpdate') {
    pipe.write('unknown-message ' + message)
    return
  }

  try {
    await pear.ready()
    await pear.updater.applyUpdate()
    pipe.write('pear:updateApplied')
  } catch (err) {
    pipe.write('pear:updateFailed ' + err.message)
  }
})

pipe.write('Hello from worker')
