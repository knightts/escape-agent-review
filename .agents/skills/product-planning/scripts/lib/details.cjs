// deck.json 의 screenDocs 로 화면 상세 문서(<화면 ID>.md)를 만듭니다. build.cjs 와 show.cjs 가 부릅니다.

/** 자동으로 만든 파일을 알아보는 첫머리. 이 표시가 없는 파일은 사람이 쓴 것으로 보고 덮어쓰지 않습니다. */
const MARK = '<!-- 자동으로 만든 파일입니다.'

const SECTIONS = ['info', 'purpose', 'entry', 'layout', 'flow', 'states', 'api', 'memo']
const KEYS = ['name', 'path', 'basis', 'purpose', 'entry', 'roleActs', 'layout', 'flow', 'states', 'apis', 'memo']

const cell = (v) => String(v).replace(/\|/g, '\\|').replace(/\n+/g, '<br>') || ' '
const item = (v) => (typeof v === 'string' ? { t: v, sub: [] } : { t: v.t, sub: v.sub || [] })
/** 목록. mark(i) 는 줄 머리, pad 는 들여쓰기입니다. */
const list = (items, mark = () => '- ', pad = '') => (items || []).flatMap((v, i) => {
  const { t, sub } = item(v), head = mark(i)
  return [`${pad}${head}${t}`, ...sub.map((s) => `${pad}${' '.repeat(head.length)}- ${s}`)]
})
const orNone = (lines) => (lines.length ? lines : ['- 없음']).join('\n')

const isText = (v) => typeof v === 'string' && !!v.trim()
const isTexts = (v) => Array.isArray(v) && v.every(isText)
const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v)
/** 목록 항목마다 맞아야 하는 모양. [검사, 알릴 말] */
const LINE = [(v) => isText(v) || (isObject(v) && isText(v.t) && (v.sub === undefined || isTexts(v.sub))), '글이거나 { "t": 글, "sub": [글] } 입니다']
const ITEMS = {
  entry: LINE, roleActs: LINE, flow: LINE, memo: LINE,
  layout: [(v) => Array.isArray(v) && v.length === 4 && v.every((c) => typeof c === 'string'), '[이름, 종류, 동작, 표시 조건] 4칸의 글입니다'],
  states: [(v) => isTexts(v) && v.length === 2, '[이름, 설명] 2칸입니다'],
  apis: [(v) => isObject(v) && isText(v.d) && (v.ids === undefined || isTexts(v.ids)), '{ "d": 설명, "ids": [ID] } 입니다'],
}

/** screenDocs 의 모양을 검사합니다. 여기를 통과한 값만 문서로 만듭니다. */
function checkDocs(deck) {
  if (deck.screenDocs === undefined) return []
  if (!isObject(deck.screenDocs)) return ['screenDocs 는 화면 ID 를 키로 하는 객체입니다']
  const bad = [], ids = new Set(deck.screens.map((s) => s[1]))
  for (const [id, d] of Object.entries(deck.screenDocs)) {
    const at = `screenDocs ${id}`
    if (!ids.has(id)) bad.push(`${at}: 화면 목록에 없습니다`)
    if (!isObject(d)) { bad.push(`${at}: 객체로 적습니다`); continue }
    for (const [k, v] of Object.entries(d)) {
      if (!KEYS.includes(k)) bad.push(`${at}: 모르는 항목 ${k}`)
      else if (!ITEMS[k]) { if (!isText(v)) bad.push(`${at}: ${k} 는 비어 있지 않은 글입니다`) }
      else if (!Array.isArray(v)) bad.push(`${at}: ${k} 는 목록입니다`)
      else v.forEach((x, i) => { if (!ITEMS[k][0](x)) bad.push(`${at}: ${k} ${i + 1}번째 줄은 ${ITEMS[k][1]}`) })
    }
  }
  return bad
}

/** 화면 하나의 상세 문서. from 은 정본 파일의 표시용 위치입니다. */
function detailMarkdown(deck, id, { from, sections = SECTIONS }) {
  const d = (deck.screenDocs || {})[id]
  const row = deck.screens.find((s) => s[1] === id), spec = deck.specs.find((s) => s.id === id)
  const name = d.name || (row && row[2]) || (spec && spec.title) || ''
  const body = {
    info: ['화면 정보', () => [`- 화면 ID: ${id}`, `- 이름: ${name}`, `- 경로: ${d.path || (spec && spec.path) || '확인 필요'}`, `- 기준: ${d.basis || '확인 필요'}`].join('\n')],
    purpose: ['목적', () => d.purpose || (spec && spec.purpose) || '확인 필요'],
    entry: ['진입 · 권한', () => ['- 진입 조건:', ...list(d.entry, undefined, '  '), '- 권한별로 할 수 있는 일:', ...list(d.roleActs, undefined, '  ')].join('\n')],
    layout: ['화면 구성', () => ['| 영역별 요소 이름 | 종류 | 동작 | 표시 조건 |', '| --- | --- | --- | --- |', ...(d.layout || []).map((r) => `| ${r.map(cell).join(' | ')} |`)].join('\n')],
    flow: ['흐름', () => orNone(list(d.flow, (i) => `${i + 1}. `))],
    states: ['상태', () => orNone((d.states || []).map(([k, v]) => `- ${k}: ${v}`))],
    api: ['연관 API', () => orNone((d.apis || []).map((a) => `- ${a.d}${a.ids && a.ids.length ? ` — ${a.ids.join(', ')}` : ''}`))],
    memo: ['이슈 메모', () => orNone(list(d.memo))],
  }
  return [
    `${MARK} 직접 고치지 말고 ${from} 의 screenDocs["${id}"] 를 고친 뒤 다시 만드세요. -->`,
    `# ${id} ${name}`,
    ...sections.map((k, i) => `## ${i + 1}. ${body[k][0]}\n\n${body[k][1]()}`),
  ].join('\n\n') + '\n'
}

module.exports = { MARK, SECTIONS, checkDocs, detailMarkdown }
