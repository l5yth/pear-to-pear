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

test('AC-25 mono returns bigint nanoseconds that advance with time', async (t) => {
  const before = clock.mono()
  t.is(typeof before, 'bigint')
  await new Promise((resolve) => setTimeout(resolve, 20))
  const elapsed = clock.mono() - before
  // A 20 ms timer: at least 15 ms in ns (not ms or us), well below 5 s.
  t.ok(elapsed >= 15000000n, 'elapsed ' + elapsed + ' ns >= 15 ms')
  t.ok(elapsed < 5000000000n, 'elapsed ' + elapsed + ' ns < 5 s')
})

test('AC-25 wall returns integer epoch milliseconds', (t) => {
  const before = Date.now()
  const now = clock.wall()
  const after = Date.now()
  t.ok(Number.isInteger(now), 'integer')
  t.ok(now >= before && now <= after, now + ' within [' + before + ', ' + after + ']')
})

test('AC-25 iso formats epoch milliseconds as ISO 8601 UTC', (t) => {
  t.is(clock.iso(0), '1970-01-01T00:00:00.000Z')
  t.is(clock.iso(1796292942120), '2026-12-03T10:15:42.120Z')
  const before = Date.now()
  const now = Date.parse(clock.iso())
  t.ok(now >= before && now <= Date.now(), 'iso() without an argument is now')
})
