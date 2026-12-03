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
 * Report rendering (SPEC S5 "Report", S12, AC-10, AC-11). Every function is
 * pure: `scripts/report.mjs` reads the files, hands their contents in and
 * writes what comes back. Nothing here reads a file or a clock (AC-25).
 *
 * The README carries four named blocks, each between
 * `<!-- BEGIN GENERATED <name> -->` and `<!-- END GENERATED <name> -->`:
 * `results` (S12 section 2), `chart` (3), `ledger` (11) and `timelog` (12).
 *
 * @module report
 */

const { summarize, percentile, LATENCIES, STAGES, NAT_CLASSES, NA } = require('./stats')
const { CLASSES } = require('./pathclass')
const { validate } = require('./record')

/** @import { TrialRecord } from './record' */
/** @import { ScenarioSummary } from './stats' */

/** Planned scenarios in report order (SPEC S6, D6); any other scenario with a file follows. */
const SCENARIOS = Object.freeze(['A-testnet', 'B-lan', 'C-wan-open', 'D-nat-nat'])

/** Generated README blocks in README order (S12 sections 2, 3, 11 and 12). */
const BLOCKS = Object.freeze(['results', 'chart', 'ledger', 'timelog'])

/** The README, relative to the repository root. */
const README = 'README.md'

/** The stage chart, relative to the repository root. */
const CHART = 'docs/stages.svg'

/**
 * Chart segments in stack order: the sequential pipeline from `join` (D24).
 * `block to sync` is sync minus first_block per trial. boot and bootstrap
 * stay in the stage table; bootstrap overlaps discover (E-024).
 */
const SEGMENTS = Object.freeze(['discover', 'connect', 'first_block', 'block to sync'])

/** Caption of the chart in the README `chart` block (D24). */
const CAPTION =
  'Stacked from join: p50 of discover, connect and first_block, then p50 of sync minus first_block per trial (block to sync). boot and bootstrap are in the stage table.'

/** Shown for a scenario without records. */
const NO_DATA = 'No data yet.'

/** Ledger classes in SPEC S10.2 order. */
const LEDGER_CLASSES = Object.freeze([
  'E-API',
  'E-FACT',
  'E-SPEC',
  'E-MEAS',
  'E-TEST',
  'E-SCOPE',
  'E-PROC'
])

/**
 * Breaks of the human, each with the decision that recorded it, its length
 * and its end: D21 (60 min, over at the G1 time), D27 (96 min, over when the
 * E-030 dialog was answered) and D29 (56 min, over when the human asked for
 * the state after G3). Every later gate deadline and the hard stop moved by
 * their lengths; build time leaves out every break that ended before the
 * latest gate.
 */
const BREAKS = Object.freeze([
  Object.freeze({ decision: 'D21', minutes: 60, end: '2026-12-03T10:31:35Z' }),
  Object.freeze({ decision: 'D27', minutes: 96, end: '2026-12-03T14:46:00Z' }),
  Object.freeze({ decision: 'D29', minutes: 56, end: '2026-12-03T16:19:00Z' })
])

/** A UTC time to the second, as the gate log writes it. */
const UTC_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/

/** Milliseconds per minute. */
const MS_PER_MIN = 60000

/** Meta fields of the conditions table and their column titles (SPEC S6). */
const META = Object.freeze([
  ['date', 'Date'],
  ['commit', 'Commit'],
  ['n_planned', 'Planned n'],
  ['probe_uplink', 'Probe uplink'],
  ['seeder_site', 'Seeder site'],
  ['seeder_nat', 'Seeder NAT']
])

/** Chart geometry in px. */
const LAYOUT = Object.freeze({
  width: 800,
  pad: 16,
  label: 112,
  legend: 112,
  top: 64,
  row: 48,
  bar: 18,
  bottom: 32
})

/**
 * Light and dark fill per segment, in `SEGMENTS` order: categorical slots 1
 * to 4 of the dataviz reference palette, whose adjacent pairs pass its colour
 * vision checks on the light and the dark surface.
 */
const FILLS = Object.freeze([
  ['#257de0', '#338ced'],
  ['#f47230', '#e76624'],
  ['#00b894', '#00a888'],
  ['#f2a600', '#d28e05']
])

/** Chart surface, primary ink and secondary ink, light then dark. */
const INKS = Object.freeze([
  ['#ffffff', '#191919'],
  ['#191919', '#efefef'],
  ['#666666', '#9c9c9c']
])

/**
 * One scenario of the report.
 *
 * @typedef {object} Scenario
 * @property {string} id - Scenario ID.
 * @property {TrialRecord[]} records - Its records; empty without a records file.
 * @property {ScenarioSummary|null} summary - Aggregate of its records; null without records.
 * @property {Record<string, unknown>|null} meta - Its meta file; null without one.
 */

/**
 * Contents of the files the report reads.
 *
 * @typedef {object} Sources
 * @property {string} readme - `README.md`.
 * @property {Record<string, string>} data - `data/*.jsonl` and `data/*.meta.json` by file name.
 * @property {string} ledger - `MODEL-ERRORS.md`.
 */

/**
 * One gate log row that has a time.
 *
 * @typedef {object} Gate
 * @property {string} gate - Gate name, for example `G2 Floor`.
 * @property {string} time - Time as written, for example `2026-12-03T11:46:23Z`.
 */

/**
 * One field line of a ledger entry; the field `_header` opens an entry.
 *
 * @typedef {object} Field
 * @property {string} id - Entry ID, for example `E-012`.
 * @property {string} field - Field name, for example `class`.
 * @property {string} value - Value after the colon.
 */

/**
 * What the report takes from `MODEL-ERRORS.md`.
 *
 * @typedef {object} Ledger
 * @property {string|null} t0 - T0 as written; null when absent.
 * @property {Gate[]} gates - Gate log rows that have a time, in file order.
 * @property {Field[]} fields - Entry fields, parsed as `scripts/ledger-check.sh` parses them.
 */

/**
 * Rows of a scenario that has records, without the scenario column.
 *
 * @callback RowsOf
 * @param {ScenarioSummary} summary - Aggregate of the scenario.
 * @returns {string[][]} Table rows.
 */

/**
 * Render every generated file from the current file contents.
 *
 * @param {Sources} sources - Contents of the README, the data files and the ledger.
 * @returns {Record<string, string>} New contents of `README.md` and `docs/stages.svg`.
 * @throws {Error} When a data file is invalid or a README block is missing.
 */
function render(sources) {
  const scenarios = collect(sources.data)
  const ledger = parseLedger(sources.ledger)
  const blocks = {
    results: results(scenarios),
    chart: '![Pipeline p50 from join per scenario in ms](' + CHART + ')\n\n' + CAPTION,
    ledger: ledgerCounts(ledger.fields),
    timelog: timelog(ledger)
  }
  return { [README]: replaceBlocks(sources.readme, blocks), [CHART]: svg(scenarios) }
}

/**
 * Name the files whose new contents differ from the current ones: the
 * `--check` logic (AC-10).
 *
 * @param {Record<string, string|null>} current - Current contents by path; null when missing.
 * @param {Record<string, string>} next - New contents by path.
 * @returns {string[]} Paths that would change, in `next` order.
 */
function stale(current, next) {
  return Object.keys(next).filter((name) => current[name] !== next[name])
}

/**
 * Replace the body of named README blocks. Text outside the blocks is kept.
 *
 * @param {string} readme - README text.
 * @param {Record<string, string>} blocks - New body per block name.
 * @returns {string} The README with each body replaced.
 * @throws {Error} When a block lacks exactly one begin marker followed by one end marker.
 */
function replaceBlocks(readme, blocks) {
  return Object.keys(blocks).reduce((text, name) => {
    const begin = '<!-- BEGIN GENERATED ' + name + ' -->'
    const end = '<!-- END GENERATED ' + name + ' -->'
    const i = text.indexOf(begin)
    const j = text.indexOf(end)
    // j < i also catches a missing end marker (-1) once the begin marker exists.
    if (i === -1 || j < i || text.includes(begin, i + 1) || text.includes(end, j + 1)) {
      throw new Error(README + ' needs one "' + begin + '" followed by one "' + end + '"')
    }
    return text.slice(0, i + begin.length) + '\n\n' + blocks[name] + '\n\n' + text.slice(j)
  }, readme)
}

/**
 * Group the data files into scenarios: the planned ones first, then any other
 * scenario that has a file, by name.
 *
 * @param {Record<string, string>} data - File contents by file name.
 * @returns {Scenario[]} Scenarios in report order.
 * @throws {Error} When a file does not parse or a record is invalid.
 */
function collect(data) {
  const found = Object.keys(data).flatMap((name) => {
    const match = /^(.+?)(\.jsonl|\.meta\.json)$/.exec(name)
    return match === null ? [] : [match[1]]
  })
  const others = [...new Set(found)].filter((id) => !SCENARIOS.includes(id)).sort()
  return [...SCENARIOS, ...others].map((id) => {
    const jsonl = data[id + '.jsonl']
    const meta = data[id + '.meta.json']
    const records = jsonl === undefined ? [] : parseRecords(jsonl, id + '.jsonl', id)
    return {
      id,
      records,
      summary: records.length === 0 ? null : summarize(records)[id],
      meta: meta === undefined ? null : parseMeta(meta, id + '.meta.json')
    }
  })
}

/**
 * Parse a JSONL file of schema 1 records (AC-24).
 *
 * @param {string} text - File contents.
 * @param {string} name - File name for messages.
 * @param {string|null} id - Scenario every record must name; null accepts any.
 * @returns {TrialRecord[]} Records in file order; blank lines are skipped.
 * @throws {Error} Naming the line when it is not JSON or not a valid record.
 */
function parseRecords(text, name, id) {
  return text.split('\n').flatMap((line, i) => {
    if (line.trim() === '') return []
    const where = name + ':' + (i + 1)
    const value = json(line, where)
    const problems = validate(value)
    const record = /** @type {TrialRecord} */ (value)
    if (problems.length === 0 && id !== null && record.scenario !== id) problems.push('scenario')
    if (problems.length > 0) throw new Error(where + ': invalid record: ' + problems.join(', '))
    return [record]
  })
}

/**
 * Parse a meta file (SPEC S6).
 *
 * @param {string} text - File contents.
 * @param {string} name - File name for messages.
 * @returns {Record<string, unknown>} The meta object.
 * @throws {Error} When the file is not a JSON object.
 */
function parseMeta(text, name) {
  const value = json(text, name)
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(name + ': not a JSON object')
  }
  return /** @type {Record<string, unknown>} */ (value)
}

/**
 * Parse one JSON text.
 *
 * @param {string} text - JSON text.
 * @param {string} where - File, and line where there is one, for the message.
 * @returns {unknown} The value.
 * @throws {Error} When `text` is not JSON.
 */
function json(text, where) {
  try {
    return JSON.parse(text)
  } catch {
    throw new Error(where + ': not JSON')
  }
}

/**
 * Body of the `results` block (S12 section 2): the content of AC-11 per
 * scenario, then the conditions from the meta files.
 *
 * @param {Scenario[]} scenarios - Scenarios in report order.
 * @returns {string} Markdown.
 */
function results(scenarios) {
  const outcomes = rowsOf(scenarios, 3, (s) => [
    [String(s.n), rate(s.conn_rate, s.conn, s.n), rate(s.sync_rate, s.ok, s.conn)]
  ])
  const latency = rowsOf(scenarios, 5, (s) =>
    LATENCIES.map((k) => {
      const l = s.latency[k]
      return ['`' + k + '_ms`', String(l.m), ms(l.p50), ms(l.p95), ms(l.max)]
    })
  )
  const stages = rowsOf(scenarios, STAGES.length, (s) => [STAGES.map((k) => ms(s.stages[k]))])
  const paths = rowsOf(scenarios, CLASSES.length, (s) => [CLASSES.map((k) => String(s.paths[k]))])
  const nat = rowsOf(scenarios, NAT_CLASSES.length, (s) => [
    NAT_CLASSES.map((k) => String(s.nat[k]))
  ])
  const conditions = scenarios.map(({ id, meta }) =>
    meta === null
      ? [id, 'No meta file.', ...META.slice(1).map(() => '')]
      : [id, ...META.map(([key]) => metaText(meta[key]))]
  )
  return [
    'Outcomes; n counts every trial started.',
    markdown(['Scenario', 'n', 'Connection success', 'Sync success'], outcomes, 'lrrr'),
    'Latency in ms; m counts the trials in which the metric exists; p95 is n/a for m < 20.',
    markdown(['Scenario', 'Metric', 'm', 'p50', 'p95', 'max'], latency, 'llrrrr'),
    'Stage p50 in ms.',
    markdown(['Scenario', ...STAGES], stages, 'lrrrrrr'),
    'Path class of the first topic connection; trials with a connection.',
    markdown(['Scenario', ...CLASSES], paths, 'lrrrrr'),
    'NAT class of the probe; every trial.',
    markdown(['Scenario', ...NAT_CLASSES], nat, 'lrrrr'),
    'Conditions from `data/<scenario>.meta.json`.',
    markdown(['Scenario', ...META.map(([, title]) => title)], conditions, 'lllrlll')
  ].join('\n\n')
}

/**
 * Table rows for every scenario: the rows of `fill` for a scenario with
 * records, one `No data yet.` row for a scenario without.
 *
 * @param {Scenario[]} scenarios - Scenarios in report order.
 * @param {number} columns - Columns after the scenario column.
 * @param {RowsOf} fill - Rows of a scenario with records.
 * @returns {string[][]} Rows, each starting with the scenario ID.
 */
function rowsOf(scenarios, columns, fill) {
  return scenarios.flatMap(({ id, summary }) =>
    summary === null
      ? [[id, NO_DATA, ...Array.from({ length: columns - 1 }, () => '')]]
      : fill(summary).map((row) => [id, ...row])
  )
}

/**
 * Body of the `ledger` block (S12 section 11): counts as
 * `scripts/ledger-check.sh --summary` takes them, by class, by `caught_by`,
 * predicted against unpredicted, and total `cost_min`.
 *
 * @param {Field[]} fields - Entry fields of the ledger.
 * @returns {string} Markdown.
 */
function ledgerCounts(fields) {
  const classes = valuesOf(fields, 'class')
  const predicted = valuesOf(fields, 'predicted')
  const hits = predicted.filter((v) => /^P[0-9]+/.test(v)).length
  // As awk's `$3 + 0`: the leading number of the value, 0 when there is none.
  const cost = valuesOf(fields, 'cost_min').reduce((total, v) => total + (parseFloat(v) || 0), 0)
  const extra = [...new Set(classes)].filter((c) => !LEDGER_CLASSES.includes(c)).sort()
  const totals = [
    String(valuesOf(fields, '_header').length),
    String(hits),
    String(predicted.length - hits),
    String(Math.round(cost * 10) / 10)
  ]
  return [
    markdown(['Entries', 'Predicted', 'Unpredicted', 'cost_min total'], [totals], 'rrrr'),
    markdown(['Class', 'Entries'], tally(classes, [...LEDGER_CLASSES, ...extra]), 'lr'),
    markdown(['Caught by', 'Entries'], tally(valuesOf(fields, 'caught_by'), null), 'lr')
  ].join('\n\n')
}

/**
 * Values of one field over every entry.
 *
 * @param {Field[]} fields - Entry fields.
 * @param {string} name - Field name.
 * @returns {string[]} Values in file order.
 */
function valuesOf(fields, name) {
  return fields.filter((f) => f.field === name).map((f) => f.value)
}

/**
 * Count each distinct value.
 *
 * @param {string[]} values - Values to count.
 * @param {string[]|null} order - Names to list in this order, also when they
 *   never occur; null lists the values that occur, most frequent first, ties
 *   by name.
 * @returns {string[][]} Rows of name and count.
 */
function tally(values, order) {
  const names = order ?? [...new Set(values)].sort()
  const counts = names.map((name) => ({ name, n: values.filter((v) => v === name).length }))
  if (order === null) counts.sort((a, b) => b.n - a.n)
  return counts.map(({ name, n }) => [name, String(n)])
}

/**
 * Body of the `timelog` block (S12 section 12): gate log rows with their time
 * since T0, T0, the breaks, and the build time: from T0 to the latest gate,
 * minus every break that ended before it (AC-20).
 *
 * @param {Ledger} ledger - The parsed ledger.
 * @returns {string} Markdown.
 */
function timelog(ledger) {
  const start = instant(ledger.t0)
  const rows = ledger.gates.map(({ gate, time }) => [gate, time, since(start, instant(time))])
  const reached = ledger.gates.flatMap(({ gate, time }) => {
    const at = instant(time)
    return at === null ? [] : [{ gate, at }]
  })
  let build = NA
  if (start !== null && reached.length > 0) {
    const last = reached.reduce((a, b) => (b.at > a.at ? b : a))
    const minutes = BREAKS.filter((b) => last.at >= Date.parse(b.end)).reduce(
      (sum, b) => sum + b.minutes,
      0
    )
    build =
      hours(last.at - start - minutes * MS_PER_MIN) +
      ' (' +
      last.gate +
      ' at T+' +
      hours(last.at - start) +
      (minutes > 0 ? ', minus ' + minutes + ' min of breaks' : '') +
      ')'
  }
  return [
    markdown(['Gate', 'Time (UTC)', 'T+'], rows, 'llr'),
    [
      '- T0: ' + (ledger.t0 ?? NA),
      ...BREAKS.map(
        (b) =>
          '- Break (' +
          b.decision +
          '): ' +
          b.minutes +
          ' min; every later gate deadline and the hard stop moved by +' +
          b.minutes +
          ' min'
      ),
      '- Build time: ' + build
    ].join('\n')
  ].join('\n\n')
}

/**
 * Read a UTC time to the second.
 *
 * @param {string|null} text - Time as written in the ledger.
 * @returns {number|null} Milliseconds since the Unix epoch; null when `text` is not such a time.
 */
function instant(text) {
  return text !== null && UTC_RE.test(text) ? Date.parse(text) : null
}

/**
 * Time from T0 to a gate.
 *
 * @param {number|null} start - T0 in ms.
 * @param {number|null} end - Gate time in ms.
 * @returns {string} `h:mm`, or `n/a` when a time is missing.
 */
function since(start, end) {
  return start === null || end === null ? NA : hours(end - start)
}

/**
 * Format a duration as hours and minutes, the minutes rounded down.
 *
 * @param {number} span - Duration in ms.
 * @returns {string} For example `3:28`.
 */
function hours(span) {
  const min = Math.floor(span / MS_PER_MIN)
  return Math.floor(min / 60) + ':' + String(min % 60).padStart(2, '0')
}

/**
 * Parse what the report uses from `MODEL-ERRORS.md`. Entries are parsed as
 * `scripts/ledger-check.sh` parses them: code fences are skipped, an entry
 * opens at `### E-NNN`, any other heading closes it, and its fields are
 * `- name: value` lines.
 *
 * @param {string} text - Ledger contents.
 * @returns {Ledger} T0, timed gate rows and entry fields.
 */
function parseLedger(text) {
  /** @type {string|null} */
  let t0 = null
  /** @type {Gate[]} */
  const gates = []
  /** @type {Field[]} */
  const fields = []
  let fence = false
  let id = ''
  for (const line of text.split('\n')) {
    if (line.startsWith('```')) {
      fence = !fence
      continue
    }
    if (fence) continue
    const t = /^\*\*T0:\*\* `([^`]*)`/.exec(line)
    if (t !== null) t0 = t[1]
    const gate = /^\| (G[0-9]+[^|]*)\|([^|]*)\|/.exec(line)
    if (gate !== null && gate[2].trim() !== '') {
      gates.push({ gate: gate[1].trim(), time: gate[2].trim() })
    }
    if (/^#+ /.test(line)) {
      const head = /^### (E-[0-9]{3})( |$)/.exec(line)
      id = head === null ? '' : head[1]
      if (id !== '') fields.push({ id, field: '_header', value: '' })
    } else if (id !== '') {
      const field = /^- ([a-z_]+): ?(.*)$/.exec(line)
      if (field !== null) fields.push({ id, field: field[1], value: field[2] })
    }
  }
  return { t0, gates, fields }
}

/**
 * The stage chart (AC-11, D24): one horizontal stacked bar per scenario from
 * the p50s of the sequential pipeline from `join`, a legend, and the p50s in
 * ms under each bar. Same input, same bytes: no time, numbers to one decimal.
 *
 * @param {Scenario[]} scenarios - Scenarios in report order.
 * @returns {string} SVG document with its licence header.
 */
function svg(scenarios) {
  const { width, pad, label, legend, top, row, bar, bottom } = LAYOUT
  const x0 = pad + label
  const height = top + scenarios.length * row + bottom
  const p50s = scenarios.map(({ summary, records }) =>
    summary === null ? null : pipelineP50s(summary, records)
  )
  const max = Math.max(0, ...p50s.map((v) => (v === null ? 0 : sum(v))))
  const scale = max > 0 ? (width - x0 - pad) / max : 0
  const out = [
    '<!-- SPDX-FileCopyrightText: 2026-2027 Afri Blanck (@l5yth) -->',
    '<!-- SPDX-License-Identifier: Apache-2.0 -->',
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
      width +
      '" height="' +
      height +
      '" viewBox="0 0 ' +
      width +
      ' ' +
      height +
      '" role="img" aria-labelledby="title" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="12">',
    '<title id="title">Pipeline p50 from join per scenario in ms</title>',
    '<style>' + style() + '</style>',
    '<rect class="surface" width="' + width + '" height="' + height + '"/>',
    '<text class="ink" x="' +
      pad +
      '" y="24" font-size="14" font-weight="600">' +
      'Pipeline p50 from join per scenario, ms</text>',
    ...SEGMENTS.flatMap((segment, i) => {
      const x = pad + i * legend
      return [
        '<rect class="s' + i + '" x="' + x + '" y="36" width="10" height="10" rx="2"/>',
        '<text class="sub" x="' + (x + 14) + '" y="45">' + segment + '</text>'
      ]
    }),
    ...scenarios.flatMap(({ id }, k) => {
      const y = top + k * row
      const values = p50s[k]
      const name = '<text class="ink" x="' + pad + '" y="' + (y + 13) + '">' + xml(id) + '</text>'
      if (values === null) {
        return [
          name,
          '<text class="sub" x="' + x0 + '" y="' + (y + 13) + '">' + NO_DATA + '</text>'
        ]
      }
      let x = x0
      const segments = values.flatMap((v, i) => {
        if (v === null || v <= 0) return []
        const rect =
          '<rect class="seg s' +
          i +
          '" x="' +
          num(x) +
          '" y="' +
          y +
          '" width="' +
          num(v * scale) +
          '" height="' +
          bar +
          '"><title>' +
          xml(id) +
          ' ' +
          SEGMENTS[i] +
          ' p50 ' +
          ms(v) +
          ' ms</title></rect>'
        x += v * scale
        return [rect]
      })
      const labels = SEGMENTS.map((segment, i) => segment + ' ' + ms(values[i])).join(', ') + ' ms'
      return [
        name,
        ...segments,
        '<text class="sub" x="' + x0 + '" y="' + (y + bar + 15) + '">' + labels + '</text>'
      ]
    }),
    '<text class="sub" x="' +
      pad +
      '" y="' +
      (height - 12) +
      '">Segments in order from join; block to sync is sync minus first_block per trial.</text>',
    '</svg>'
  ]
  return out.join('\n') + '\n'
}

/**
 * p50 of every chart segment of a scenario, in `SEGMENTS` order (D24): the
 * stage p50s of discover, connect and first_block, then the p50 of sync minus
 * first_block over the trials that have both.
 *
 * @param {ScenarioSummary} summary - Aggregate of the scenario.
 * @param {TrialRecord[]} records - Its records.
 * @returns {Array<number|null>} p50 in ms, null for a segment no trial reached.
 */
function pipelineP50s(summary, records) {
  const tail = records.flatMap(({ ms: m }) =>
    typeof m.sync === 'number' && typeof m.first_block === 'number' ? [m.sync - m.first_block] : []
  )
  const { discover, connect, first_block: block } = summary.stages
  return [discover, connect, block, percentile(tail, 0.5)]
}

/**
 * Sum of the values that exist.
 *
 * @param {Array<number|null>} values - Values, null for a missing one.
 * @returns {number} The sum; 0 for none.
 */
function sum(values) {
  return values.reduce((/** @type {number} */ total, v) => total + (v ?? 0), 0)
}

/**
 * The chart's style sheet: light colours, then dark ones for a dark scheme.
 *
 * @returns {string} CSS.
 */
function style() {
  return rules(0) + '@media (prefers-color-scheme:dark){' + rules(1) + '}'
}

/**
 * Style rules of one colour scheme.
 *
 * @param {number} scheme - 0 for light, 1 for dark.
 * @returns {string} CSS rules.
 */
function rules(scheme) {
  const [surface, ink, sub] = INKS.map((pair) => pair[scheme])
  return (
    '.surface{fill:' +
    surface +
    '}.ink{fill:' +
    ink +
    '}.sub{fill:' +
    sub +
    '}.seg{stroke:' +
    surface +
    ';stroke-width:2}' +
    FILLS.map((pair, i) => '.s' + i + '{fill:' + pair[scheme] + '}').join('')
  )
}

/**
 * Plain-text floor table of one JSONL file (`--table`, AC-14): n, connection
 * and sync success, p50, p95 and max of the latencies, p50 of every stage.
 *
 * @param {string} text - File contents.
 * @param {string} name - File name for messages.
 * @returns {string} One table per scenario in the file, or `No data yet.`.
 * @throws {Error} When a line is not JSON or not a valid record.
 */
function floorTable(text, name) {
  const summaries = summarize(parseRecords(text, name, null))
  const ids = Object.keys(summaries)
  if (ids.length === 0) return name + ': ' + NO_DATA + '\n'
  const tables = ids.map((id) => {
    const s = summaries[id]
    const latency = LATENCIES.map((k) => {
      const l = s.latency[k]
      return [k + '_ms', String(l.m), ms(l.p50), ms(l.p95), ms(l.max)]
    })
    return [
      id +
        ': n ' +
        s.n +
        ', connection success ' +
        rate(s.conn_rate, s.conn, s.n) +
        ', sync success ' +
        rate(s.sync_rate, s.ok, s.conn),
      plain([['metric', 'm', 'p50', 'p95', 'max'], ...latency]),
      plain([
        ['stage', ...STAGES],
        ['p50 ms', ...STAGES.map((k) => ms(s.stages[k]))]
      ])
    ].join('\n\n')
  })
  return tables.join('\n\n') + '\n'
}

/**
 * Render a Markdown table with padded columns.
 *
 * @param {string[]} header - Column titles.
 * @param {string[][]} rows - Body rows.
 * @param {string} align - One letter per column: `l` left, `r` right.
 * @returns {string} The table, without a trailing newline.
 */
function markdown(header, rows, align) {
  const all = [header, ...rows].map((row) => row.map(cell))
  const widths = header.map((_, c) => Math.max(3, ...all.map((row) => row[c].length)))
  const lines = all.map(
    (row) =>
      '| ' +
      row
        .map((v, c) => (align[c] === 'r' ? v.padStart(widths[c]) : v.padEnd(widths[c])))
        .join(' | ') +
      ' |'
  )
  const rule =
    '| ' +
    widths.map((w, c) => (align[c] === 'r' ? '-'.repeat(w - 1) + ':' : '-'.repeat(w))).join(' | ') +
    ' |'
  return [lines[0], rule, ...lines.slice(1)].join('\n')
}

/**
 * Render a plain-text table: first column left-aligned, the others right-aligned.
 *
 * @param {string[][]} rows - Rows, the first one the header.
 * @returns {string} The table, without a trailing newline.
 */
function plain(rows) {
  const widths = rows[0].map((_, c) => Math.max(...rows.map((row) => row[c].length)))
  return rows
    .map((row) =>
      row.map((v, c) => (c === 0 ? v.padEnd(widths[c]) : v.padStart(widths[c]))).join('  ')
    )
    .join('\n')
}

/**
 * Make text safe for a Markdown table cell.
 *
 * @param {string} value - Cell text.
 * @returns {string} The text with `|` escaped and line breaks as spaces.
 */
function cell(value) {
  return value.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ')
}

/**
 * Make text safe for SVG.
 *
 * @param {string} value - Text.
 * @returns {string} The text with `&`, `<`, `>` and `"` as entities.
 */
function xml(value) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/**
 * Format a millisecond value.
 *
 * @param {number|string|null} value - A value, `n/a`, or null.
 * @returns {string} The value to one decimal, or `n/a`.
 */
function ms(value) {
  return typeof value === 'number' ? value.toFixed(1) : NA
}

/**
 * Format a success rate with its counts.
 *
 * @param {number|null} r - Rate in [0, 1]; null when the denominator is 0.
 * @param {number} part - Numerator.
 * @param {number} whole - Denominator.
 * @returns {string} For example `95.2 % (20/21)`, or `n/a`.
 */
function rate(r, part, whole) {
  return r === null ? NA : (r * 100).toFixed(1) + ' % (' + part + '/' + whole + ')'
}

/**
 * Format a meta value.
 *
 * @param {unknown} value - A meta field.
 * @returns {string} The value as text; empty for null or a missing field.
 */
function metaText(value) {
  return value === null || value === undefined ? '' : String(value)
}

/**
 * Format an SVG coordinate or length.
 *
 * @param {number} value - Pixels.
 * @returns {string} The value rounded to 0.1 px.
 */
function num(value) {
  return String(Math.round(value * 10) / 10)
}

module.exports = {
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
}
