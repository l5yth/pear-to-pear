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

// Fixtures in test/fixtures/report: README.md, MODEL-ERRORS.md, and the data
// files in records.js. A-testnet.jsonl holds 20 ok trials with ttfp 810 to
// 1000 ms in steps of 10, first_block 31 to 50, sync 202 to 240 in steps of 2,
// bootstrap 401 to 420, boot 91 to 110, connect 100, and one timeout_conn
// trial with bootstrap 500 and boot 150. C-wan-open.jsonl holds one ok, one
// timeout_sync and one watchdog error trial. B-lan and D-nat-nat have no
// file; E-rtt-sweep has a meta file only. Every expected number below is
// computed by hand from those marks: nearest rank, no interpolation.

const { test } = require('brittle')
const fs = require('bare-fs')
const path = require('bare-path')
const {
  render,
  stale,
  replaceBlocks,
  floorTable,
  parseLedger,
  BLOCKS,
  SCENARIOS,
  README,
  CHART,
  NO_DATA
} = require('../../lib/report')
const FILES = require('../fixtures/report/records')

const DIR = path.join(__dirname, '..', 'fixtures', 'report')

/**
 * Read a fixture file.
 *
 * @param {string} name - File name in test/fixtures/report.
 * @returns {string} Its contents.
 */
function fixture(name) {
  return fs.readFileSync(path.join(DIR, name), 'utf8')
}

/**
 * Sources of the fixture repository: README, data files and ledger.
 *
 * @param {object} [over] - Sources to replace.
 * @returns {{ readme: string, data: Record<string, string>, ledger: string }} Input of render.
 */
function sources(over = {}) {
  const data = { ...FILES }
  return { readme: fixture('README.md'), data, ledger: fixture('MODEL-ERRORS.md'), ...over }
}

/**
 * Body of one generated README block.
 *
 * @param {string} readme - README text.
 * @param {string} name - Block name.
 * @returns {string} Text between the markers, without the blank lines around it.
 */
function block(readme, name) {
  const begin = '<!-- BEGIN GENERATED ' + name + ' -->\n\n'
  const end = '\n\n<!-- END GENERATED ' + name + ' -->'
  return readme.slice(readme.indexOf(begin) + begin.length, readme.indexOf(end))
}

/**
 * Markdown tables of a block body, each as rows of trimmed cells, without the
 * delimiter row. An escaped `\|` stays inside its cell.
 *
 * @param {string} body - Block body.
 * @returns {string[][][]} Tables in order.
 */
function tables(body) {
  return body
    .split('\n\n')
    .filter((part) => part.startsWith('|'))
    .map((part) =>
      part
        .split('\n')
        .filter((_, i) => i !== 1)
        .map((line) =>
          line
            .slice(1, -1)
            .split(/(?<!\\)\|/)
            .map((c) => c.trim())
        )
    )
}

test('AC-11 n and success rates per scenario; failed trials stay in n', (t) => {
  const [outcomes] = tables(block(render(sources())[README], 'results'))
  t.alike(outcomes, [
    ['Scenario', 'n', 'Connection success', 'Sync success'],
    ['A-testnet', '21', '95.2 % (20/21)', '100.0 % (20/20)'],
    ['B-lan', NO_DATA, '', ''],
    ['C-wan-open', '3', '66.7 % (2/3)', '50.0 % (1/2)'],
    ['D-nat-nat', NO_DATA, '', ''],
    ['E-rtt-sweep', NO_DATA, '', '']
  ])
  t.alike(SCENARIOS, ['A-testnet', 'B-lan', 'C-wan-open', 'D-nat-nat'])
})

test('AC-11 p50, p95 and max of ttfp_ms, first_block_ms and sync_ms; p95 n/a for m < 20', (t) => {
  const latency = tables(block(render(sources())[README], 'results'))[1]
  t.alike(latency, [
    ['Scenario', 'Metric', 'm', 'p50', 'p95', 'max'],
    ['A-testnet', '`ttfp_ms`', '20', '900.0', '990.0', '1000.0'],
    ['A-testnet', '`first_block_ms`', '20', '40.0', '49.0', '50.0'],
    ['A-testnet', '`sync_ms`', '20', '220.0', '238.0', '240.0'],
    ['B-lan', NO_DATA, '', '', '', ''],
    ['C-wan-open', '`ttfp_ms`', '2', '1500.0', 'n/a', '2500.0'],
    ['C-wan-open', '`first_block_ms`', '2', '60.0', 'n/a', '80.0'],
    ['C-wan-open', '`sync_ms`', '1', '300.0', 'n/a', '300.0'],
    ['D-nat-nat', NO_DATA, '', '', '', ''],
    ['E-rtt-sweep', NO_DATA, '', '', '', '']
  ])
  // Without the first ok trial, m is 19: p95 turns n/a, p50 is rank 10 of 820..1000.
  const src = sources()
  const fewer = src.data['A-testnet.jsonl'].split('\n').slice(1).join('\n')
  const data = { ...src.data, 'A-testnet.jsonl': fewer }
  const row = tables(block(render({ ...src, data })[README], 'results'))[1][1]
  t.alike(row, ['A-testnet', '`ttfp_ms`', '19', '910.0', 'n/a', '1000.0'])
})

test('AC-11 p50 of every stage, path counts with unknown, probe NAT counts, conditions', (t) => {
  const [, , stages, paths, nat, conditions] = tables(block(render(sources())[README], 'results'))
  t.alike(stages, [
    ['Scenario', 'boot', 'bootstrap', 'discover', 'connect', 'first_block', 'sync'],
    ['A-testnet', '101.0', '411.0', '800.0', '100.0', '40.0', '220.0'],
    ['B-lan', NO_DATA, '', '', '', '', ''],
    ['C-wan-open', '130.0', '1200.0', '1000.0', '500.0', '60.0', '300.0'],
    ['D-nat-nat', NO_DATA, '', '', '', '', ''],
    ['E-rtt-sweep', NO_DATA, '', '', '', '', '']
  ])
  t.alike(paths, [
    ['Scenario', 'local', 'lan', 'open', 'punched', 'unknown'],
    ['A-testnet', '20', '0', '0', '0', '0'],
    ['B-lan', NO_DATA, '', '', '', ''],
    ['C-wan-open', '0', '0', '0', '1', '1'],
    ['D-nat-nat', NO_DATA, '', '', '', ''],
    ['E-rtt-sweep', NO_DATA, '', '', '', '']
  ])
  t.alike(nat, [
    ['Scenario', 'open', 'consistent', 'random', 'unknown'],
    ['A-testnet', '21', '0', '0', '0'],
    ['B-lan', NO_DATA, '', '', ''],
    ['C-wan-open', '0', '2', '0', '1'],
    ['D-nat-nat', NO_DATA, '', '', ''],
    ['E-rtt-sweep', NO_DATA, '', '', '']
  ])
  t.alike(conditions, [
    ['Scenario', 'Date', 'Commit', 'Planned n', 'Probe uplink', 'Seeder site', 'Seeder NAT'],
    ['A-testnet', '2026-12-03', 'abc1234', '21', 'loopback', 'same host', 'none'],
    ['B-lan', 'No meta file.', '', '', '', '', ''],
    ['C-wan-open', '2026-12-03', 'abc1234', '3', 'residential fibre \\| DE', 'VPS, DE', 'open'],
    ['D-nat-nat', 'No meta file.', '', '', '', '', ''],
    ['E-rtt-sweep', '2026-12-03', 'abc1234', '30', 'loopback', 'same host', 'none']
  ])
})

/**
 * Segments of the stage chart.
 *
 * @param {string} svg - The chart.
 * @returns {Array<{ slot: number, x: number, y: number, w: number, id: string, stage: string, p50: number }>} Segments in document order.
 */
function segments(svg) {
  const re =
    /<rect class="seg s(\d)" x="([\d.]+)" y="(\d+)" width="([\d.]+)" height="18"><title>(\S+) ([a-z_ ]+) p50 ([\d.]+) ms<\/title><\/rect>/g
  return [...svg.matchAll(re)].map((m) => ({
    slot: Number(m[1]),
    x: Number(m[2]),
    y: Number(m[3]),
    w: Number(m[4]),
    id: m[5],
    stage: m[6],
    p50: Number(m[7])
  }))
}

test('AC-11 the chart stacks the pipeline from join per scenario (D24)', (t) => {
  const out = render(sources())
  t.is(
    block(out[README], 'chart'),
    '![Pipeline p50 from join per scenario in ms](docs/stages.svg)\n\n' +
      'Stacked from join: p50 of discover, connect and first_block, then p50 of sync minus first_block per trial (block to sync). boot and bootstrap are in the stage table.'
  )
  const svg = out[CHART]
  const lines = svg.split('\n')
  t.is(lines[0], '<!-- SPDX-FileCopyrightText: 2026-2027 Afri Blanck (@l5yth) -->')
  t.is(lines[1], '<!-- SPDX-License-Identifier: Apache-2.0 -->')
  t.ok(lines[2].startsWith('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="336"'))
  t.ok(svg.endsWith('</svg>\n'))
  t.absent(/NaN|undefined|Infinity|—/.test(svg), 'no broken number and no em-dash')
  t.ok(svg.includes('@media (prefers-color-scheme:dark)'), 'dark scheme')
  t.ok(svg.includes('>Segments in order from join; block to sync is sync minus first_block'))
  const legend = [...svg.matchAll(/<text class="sub" x="\d+" y="45">([a-z_ ]+)<\/text>/g)]
  t.alike(
    legend.map((m) => m[1]),
    ['discover', 'connect', 'first_block', 'block to sync']
  )
  const segs = segments(svg)
  t.is(segs.length, 8, 'four segments for each of the two scenarios with data')
  t.absent(
    segs.some((s) => s.stage === 'boot' || s.stage === 'bootstrap'),
    'boot and bootstrap stay in the stage table'
  )
  // A: block to sync is 170 + i for the 20 ok trials, rank 10 is 180.
  t.alike(
    segs.filter((s) => s.id === 'A-testnet').map((s) => [s.stage, s.p50, s.y]),
    [
      ['discover', 800, 64],
      ['connect', 100, 64],
      ['first_block', 40, 64],
      ['block to sync', 180, 64]
    ]
  )
  // C: only the ok trial has a sync, 300 - 60.
  t.alike(
    segs.filter((s) => s.id === 'C-wan-open').map((s) => [s.stage, s.p50, s.y]),
    [
      ['discover', 1000, 160],
      ['connect', 500, 160],
      ['first_block', 60, 160],
      ['block to sync', 240, 160]
    ]
  )
  // The longest stack, C (1800 ms), fills the 656 px between x 128 and x 784.
  const scale = 656 / 1800
  for (const id of ['A-testnet', 'C-wan-open']) {
    const bar = segs.filter((s) => s.id === id)
    t.is(bar[0].x, 128, id + ' starts at the bar origin')
    bar.forEach((s, i) => {
      t.is(s.slot, i, id + ' ' + s.stage + ' has its legend colour')
      t.ok(Math.abs(s.w - s.p50 * scale) <= 0.05, id + ' ' + s.stage + ' width ' + s.w)
      if (i > 0) t.ok(Math.abs(s.x - bar[i - 1].x - bar[i - 1].w) <= 0.15, 'stacked')
    })
  }
  const c = segs.filter((s) => s.id === 'C-wan-open').pop()
  t.ok(Math.abs(c.x + c.w - 784) <= 0.2, 'the longest bar ends at the right margin')
  t.ok(
    svg.includes('>discover 800.0, connect 100.0, first_block 40.0, block to sync 180.0 ms</text>'),
    'labels in ms'
  )
  t.is(svg.split('>No data yet.</text>').length - 1, 3, 'B, D and E have no bar')
})

test('AC-11 block to sync is the p50 of sync minus first_block per trial (D24)', (t) => {
  const lines = FILES['A-testnet.jsonl'].trim().split('\n')
  // Three ok trials and the timeout trial, with first_block and sync set per trial.
  const picked = [lines[0], lines[1], lines[2], lines[20]].map((l) => JSON.parse(l))
  const values = [
    [10, 100],
    [20, 60],
    [30, 200],
    [40, null]
  ]
  picked.forEach((r, i) => {
    r.ms.first_block = values[i][0]
    r.ms.sync = values[i][1]
  })
  const data = { 'A-testnet.jsonl': picked.map((r) => JSON.stringify(r) + '\n').join('') }
  const svg = render(sources({ data }))[CHART]
  // Per trial 90, 40 and 170: rank 2 is 90. The trial without sync is left out
  // (as 0 - 40 it would make rank 2 40), and p50 sync minus p50 first_block
  // would be 100 - 20 = 80.
  t.ok(
    svg.includes('>discover 720.0, connect 100.0, first_block 20.0, block to sync 90.0 ms</text>'),
    'labels'
  )
  t.alike(
    segments(svg).map((s) => [s.stage, s.p50]),
    [
      ['discover', 720],
      ['connect', 100],
      ['first_block', 20],
      ['block to sync', 90]
    ]
  )
})

test('AC-11 the chart without data, and other scenarios by name, escaped for SVG', (t) => {
  const svg = render(sources({ data: { 'z.meta.json': '{}', 'a<b&c.meta.json': '{}' } }))[CHART]
  t.ok(svg.includes('height="384"'), 'four planned scenarios and two more')
  t.absent(svg.includes('class="seg'), 'no bar without data')
  t.ok(svg.includes('>a&lt;b&amp;c</text>'))
  t.absent(svg.includes('a<b'))
  t.ok(svg.indexOf('>D-nat-nat</text>') < svg.indexOf('>a&lt;b&amp;c</text>'), 'planned first')
  t.ok(svg.indexOf('>a&lt;b&amp;c</text>') < svg.indexOf('>z</text>'), 'then by name')
  const readme = render(sources({ data: { 'z.meta.json': '{"date":null}' } }))[README]
  t.alike(tables(block(readme, 'results'))[5].pop(), ['z', '', '', '', '', '', ''], 'empty fields')
  const empty = render(sources({ data: {} }))[CHART]
  t.ok(empty.includes('height="288"'), 'the four planned scenarios')
  t.is(empty.split('>No data yet.</text>').length - 1, 4)
})

test('AC-10 rendering twice is byte-identical, and rendering its own output changes nothing', (t) => {
  const src = sources()
  const first = render(src)
  const again = render(src)
  t.is(again[README], first[README])
  t.is(again[CHART], first[CHART])
  t.alike(Object.keys(first), [README, CHART])
  const second = render({ ...src, readme: first[README] })
  t.is(second[README], first[README])
  t.is(second[CHART], first[CHART])
  t.absent(first[README].includes('stale results'), 'the old block body is gone')
  t.ok(first[README].endsWith('Hand-written text after the blocks.\n'))
  t.alike(BLOCKS, ['results', 'chart', 'ledger', 'timelog'])
})

test('AC-10 the check names each file that a hand edit or new data made stale', (t) => {
  const src = sources()
  const fresh = render(src)
  const committed = { [README]: fresh[README], [CHART]: fresh[CHART] }
  t.alike(stale(committed, render({ ...src, readme: fresh[README] })), [], 'fresh output passes')
  // A hand-edited number inside a block.
  const edited = fresh[README].replace('95.2 % (20/21)', '99.9 % (20/21)')
  t.not(edited, fresh[README], 'the hand edit took place')
  const next = render({ ...src, readme: edited })
  t.alike(stale({ ...committed, [README]: edited }, next), [README])
  t.is(next[README], fresh[README], 'regeneration restores the number')
  // A hand-edited chart, and a missing one.
  const chart = fresh[CHART].replace('>discover 800.0,', '>discover 801.0,')
  t.not(chart, fresh[CHART], 'the chart edit took place')
  t.alike(stale({ ...committed, [CHART]: chart }, fresh), [CHART])
  t.alike(stale({ [README]: edited, [CHART]: null }, fresh), [README, CHART])
  // Text outside the blocks is kept as it is.
  const outside = fresh[README].replace('Hand-written text', 'Edited text')
  t.not(outside, fresh[README], 'the outside edit took place')
  t.is(render({ ...src, readme: outside })[README], outside)
  // A new trial makes the committed README stale; its stage p50s leave the chart as it is.
  const a = src.data['A-testnet.jsonl']
  const more = { ...src.data, 'A-testnet.jsonl': a + a.trim().split('\n').pop() + '\n' }
  t.alike(stale(committed, render({ ...src, data: more })), [README])
})

test('AC-10 every block needs one begin marker followed by one end marker', (t) => {
  const readme = fixture('README.md')
  const pair = '<!-- BEGIN GENERATED chart -->\n<!-- END GENERATED chart -->'
  t.ok(readme.includes(pair))
  const cases = [
    readme.replace('<!-- BEGIN GENERATED chart -->', ''),
    readme.replace('<!-- END GENERATED chart -->', ''),
    readme.replace(pair, '<!-- END GENERATED chart -->\n<!-- BEGIN GENERATED chart -->'),
    readme + '<!-- BEGIN GENERATED chart -->\n',
    readme + '<!-- END GENERATED chart -->\n'
  ]
  for (const bad of cases) {
    t.not(bad, readme)
    t.exception(
      () => render(sources({ readme: bad })),
      /README\.md needs one "<!-- BEGIN GENERATED chart -->" followed by one "<!-- END GENERATED chart -->"/
    )
  }
  t.is(
    replaceBlocks('a <!-- BEGIN GENERATED x --> old <!-- END GENERATED x --> b', { x: 'new' }),
    'a <!-- BEGIN GENERATED x -->\n\nnew\n\n<!-- END GENERATED x --> b'
  )
})

test('AC-10 an invalid data file stops the report and names the line', (t) => {
  const [a1] = FILES['A-testnet.jsonl'].split('\n')
  const [c1] = FILES['C-wan-open.jsonl'].split('\n')
  /**
   * Render with these data files.
   *
   * @param {Record<string, string>} data - Data files by name.
   * @returns {Record<string, string>} The rendered files.
   */
  const run = (data) => render(sources({ data }))
  t.exception(() => run({ 'A-testnet.jsonl': a1 + '\n{"schema":' }), /A-testnet\.jsonl:2: not JSON/)
  t.exception(
    () => run({ 'A-testnet.jsonl': '{"schema":1}' }),
    /A-testnet\.jsonl:1: invalid record: keys, marks_ns, ms, scenario/
  )
  t.exception(() => run({ 'A-testnet.jsonl': c1 }), /A-testnet\.jsonl:1: invalid record: scenario$/)
  t.exception(() => run({ 'B-lan.meta.json': '[1]' }), /B-lan\.meta\.json: not a JSON object/)
  t.exception(() => run({ 'B-lan.meta.json': 'null' }), /B-lan\.meta\.json: not a JSON object/)
  t.exception(() => run({ 'B-lan.meta.json': '"x"' }), /B-lan\.meta\.json: not a JSON object/)
  t.exception(() => run({ 'B-lan.meta.json': '{' }), /B-lan\.meta\.json: not JSON/)
  // Blank lines are skipped, and files of other kinds are ignored.
  const out = run({ 'A-testnet.jsonl': '\n' + a1 + '\n\n', 'notes.txt': 'x', 'A.json': '{' })
  const [outcomes] = tables(block(out[README], 'results'))
  t.alike(outcomes[1], ['A-testnet', '1', '100.0 % (1/1)', '100.0 % (1/1)'])
  t.is(outcomes.length, 5, 'header and the four planned scenarios')
})

test('AC-18 the ledger block counts entries as ledger-check.sh --summary does', (t) => {
  const [totals, classes, caught] = tables(block(render(sources())[README], 'ledger'))
  // E-001 to E-004 only: the fenced template and the fields under "## Notes" do not count.
  t.alike(totals, [
    ['Entries', 'Predicted', 'Unpredicted', 'cost_min total'],
    ['4', '2', '2', '6.5']
  ])
  t.alike(classes, [
    ['Class', 'Entries'],
    ['E-API', '0'],
    ['E-FACT', '1'],
    ['E-SPEC', '0'],
    ['E-MEAS', '0'],
    ['E-TEST', '2'],
    ['E-SCOPE', '0'],
    ['E-PROC', '0'],
    ['E-OTHER', '1']
  ])
  t.alike(caught, [
    ['Caught by', 'Entries'],
    ['source-read', '2'],
    ['doc-check, source-read', '1'],
    ['test', '1']
  ])
  const ledger = parseLedger(fixture('MODEL-ERRORS.md'))
  t.alike(
    ledger.fields.filter((f) => f.id === 'E-003').map((f) => f.field),
    ['_header', 'class', 'predicted', 'caught_by', 'cost_min', 'amend']
  )
  t.is(ledger.fields.filter((f) => f.id === 'E-003')[4].value, 'n/a')
  const none = tables(block(render(sources({ ledger: '' }))[README], 'ledger'))
  t.alike(none[0][1], ['0', '0', '0', '0'])
  t.alike(none[2], [['Caught by', 'Entries']])
})

test('AC-20 the time log: timed gates with T+, T0, the breaks, build time without them', (t) => {
  const body = block(render(sources())[README], 'timelog')
  t.alike(tables(body)[0], [
    ['Gate', 'Time (UTC)', 'T+'],
    ['G0 Kickoff', '2026-12-03T08:36:47Z', '0:18'],
    ['G1 Ground truth', '2026-12-03T10:31:35Z', '2:13'],
    ['G2 Floor', '2026-12-03T11:46:23Z', '3:28']
  ])
  const facts = body.split('\n\n')[1]
  t.is(
    facts,
    [
      '- T0: 2026-12-03T08:17:50Z',
      '- Break (D21): 60 min; every later gate deadline and the hard stop moved by +60 min',
      '- Break (D27): 96 min; every later gate deadline and the hard stop moved by +96 min',
      '- Break (D29): 56 min; every later gate deadline and the hard stop moved by +56 min',
      '- Build time: 2:28 (G2 Floor at T+3:28, minus 60 min of breaks)'
    ].join('\n')
  )
  const ledger = fixture('MODEL-ERRORS.md')
  /**
   * Time log facts of a changed ledger.
   *
   * @param {string|RegExp} from - Text to replace in the fixture ledger.
   * @param {string} to - Replacement.
   * @returns {string[]} The block body split in table and facts.
   */
  const variant = (from, to) => {
    const changed = ledger.replace(from, to)
    t.not(changed, ledger, 'the ledger edit took place')
    return block(render(sources({ ledger: changed }))[README], 'timelog').split('\n\n')
  }
  // G1 at the end of the break counts it; a malformed G2 time gives no T+.
  const bad = variant('| 2026-12-03T11:46:23Z |', '| 11:46Z |')
  t.ok(bad[0].includes('| G2 Floor        | 11:46Z               |  n/a |'))
  t.ok(bad[1].endsWith('- Build time: 1:13 (G1 Ground truth at T+2:13, minus 60 min of breaks)'))
  // A gate after the second break subtracts both breaks.
  const late = variant('| 2026-12-03T11:46:23Z |', '| 2026-12-03T15:00:00Z |')
  t.ok(late[1].endsWith('- Build time: 4:06 (G2 Floor at T+6:42, minus 156 min of breaks)'))
  // A gate after the third break subtracts all three.
  const later = variant('| 2026-12-03T11:46:23Z |', '| 2026-12-03T16:30:00Z |')
  t.ok(later[1].endsWith('- Build time: 4:40 (G2 Floor at T+8:12, minus 212 min of breaks)'))
  // Before the break ended, nothing is subtracted.
  const early = variant(/\| 2026-12-03T1[01]:\d\d:\d\dZ \|/g, '| |')
  t.ok(early[1].endsWith('- Build time: 0:18 (G0 Kickoff at T+0:18)'))
  // Without T0 there is no T+ and no build time.
  const noT0 = variant('**T0:** `2026-12-03T08:17:50Z`', '')
  t.ok(noT0[0].includes('| G0 Kickoff      | 2026-12-03T08:36:47Z | n/a |'))
  t.ok(noT0[1].startsWith('- T0: n/a\n'))
  t.ok(noT0[1].endsWith('- Build time: n/a'))
})

test('AC-14 the floor table prints n, success rates, latencies and stage p50s', (t) => {
  t.is(
    floorTable(FILES['A-testnet.jsonl'], 'A-testnet.jsonl'),
    [
      'A-testnet: n 21, connection success 95.2 % (20/21), sync success 100.0 % (20/20)',
      '',
      'metric           m    p50    p95     max',
      'ttfp_ms         20  900.0  990.0  1000.0',
      'first_block_ms  20   40.0   49.0    50.0',
      'sync_ms         20  220.0  238.0   240.0',
      '',
      'stage    boot  bootstrap  discover  connect  first_block   sync',
      'p50 ms  101.0      411.0     800.0    100.0         40.0  220.0',
      ''
    ].join('\n')
  )
  const both = floorTable(FILES['C-wan-open.jsonl'] + FILES['A-testnet.jsonl'], 'x.jsonl')
  t.ok(
    both.startsWith(
      'C-wan-open: n 3, connection success 66.7 % (2/3), sync success 50.0 % (1/2)\n\n'
    )
  )
  t.ok(both.includes('\nttfp_ms         2  1500.0  n/a  2500.0\n'))
  t.ok(both.includes('\n\nA-testnet: n 21, connection success 95.2 % (20/21),'))
  t.is(floorTable('', 'empty.jsonl'), 'empty.jsonl: No data yet.\n')
  t.is(floorTable('\n', 'empty.jsonl'), 'empty.jsonl: No data yet.\n')
  t.exception(() => floorTable('nope\n', 'x.jsonl'), /x\.jsonl:1: not JSON/)
})
