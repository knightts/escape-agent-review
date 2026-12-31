// 실행: node <스킬 폴더>/scripts/show.cjs [--config <파일>] <화면 ID> [--md]
// deck.json 전체를 읽지 않고 화면 하나의 내용만 봅니다. 아무것도 고치지 않습니다.
// --md 를 주면 screenDocs 로 만들 상세 문서를 화면에만 출력합니다.
const { load, takeConfigArg, readJson, stop } = require('./lib/config.cjs')
const { checkDocs, detailMarkdown } = require('./lib/details.cjs')

const { file, rest } = takeConfigArg(process.argv.slice(2))
const ids = rest.filter((a) => a !== '--md')
if (ids.length !== 1) stop('화면 ID 하나를 적으세요. 예: show.cjs SCR-01-001')
const cfg = load(file), deck = readJson(cfg.deck), id = ids[0]
const screen = deck.screens.find((s) => s[1] === id)
if (!screen) stop(`화면 목록에 없는 ID: ${id}`)

if (rest.includes('--md')) {
  if (!(deck.screenDocs || {})[id]) stop(`screenDocs["${id}"] 가 없습니다`)
  const bad = checkDocs(deck).filter((m) => m === 'screenDocs 는 화면 ID 를 키로 하는 객체입니다' || m.startsWith(`screenDocs ${id}:`))
  if (bad.length) stop(bad.join('\n'))
  process.stdout.write(detailMarkdown(deck, id, { from: cfg.show(cfg.deck), sections: cfg.sections }))
} else {
  const specs = deck.specs.filter((s) => s.id === id).map(({ frames, ...s }) => s)
  const used = new Set(specs.flatMap((s) => s.notes.flatMap((n) => n.p || [])))
  const at = (rows) => rows.filter((r) => r.at === id)
  console.log(JSON.stringify({
    screen, specs, screenDoc: (deck.screenDocs || {})[id] || null,
    policies: deck.policies.filter((p) => used.has(p.id)),
    validations: { required: at(deck.validations.required), check: at(deck.validations.check) },
  }, null, 1))
}
