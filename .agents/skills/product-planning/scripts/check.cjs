// 실행: node <스킬 폴더>/scripts/check.cjs [--config <파일>] [화면 ID ... | --all] [--report <파일>]
// 기획서를 다시 만들고, 만들 때 찾지 못하는 문제를 더 찾습니다.
// --all: 화면 목록의 모든 화면을 문구 대조합니다. 같은 문구가 여러 화면에 있으면 화면마다 따로 알립니다(Figma 에 올리기 전 최종 검수용).
// --report <파일>: 같은 결과를 확인 칸이 있는 마크다운으로 저장합니다. 고칠 것이 있으면 종료 코드 1 입니다.
const fs = require('fs'), path = require('path')
const { load, takeConfigArg, readText, slash } = require('./lib/config.cjs')
const { run } = require('./build.cjs')

const { file, rest } = takeConfigArg(process.argv.slice(2))
const all = rest.includes('--all'), ri = rest.indexOf('--report')
if (ri >= 0 && (!rest[ri + 1] || rest[ri + 1].startsWith('--'))) { console.error('--report 다음에 저장할 파일을 적습니다'); process.exit(2) }
const reportFile = ri >= 0 ? path.resolve(rest[ri + 1]) : null
let ids = rest.filter((a, i) => a !== '--all' && (ri < 0 || (i !== ri && i !== ri + 1)))
const cfg = load(file), fix = [], look = [], skip = []

// 1. 다시 만들기
const { count, bad, deck, changes } = run(cfg)
console.log(`${count}장을 만들었습니다.`)
if (changes) console.log(changes)
fix.push(...bad)

const src = readText(cfg.deck), name = path.basename(cfg.deck)
const listed = new Set(deck.screens.map((s) => s[1]))
if (all) ids = [...new Set(deck.screens.map((s) => s[1]))]
const detail = (id) => path.join(cfg.details, id + '.md')
const details = !cfg.details || !fs.existsSync(cfg.details) ? [] : fs.readdirSync(cfg.details).filter((f) => f.endsWith('.md') && cfg.pattern.test(f.slice(0, -3)))

// 2. 쓰지 않는 표현. 화면 문구 인용(「」)은 화면 그대로 적어야 하므로 뺍니다
const glossaryWords = ((deck.glossary || {}).doc || []).flatMap((r) => r[1].split(', '))
const words = [...new Set(['보인다', '보여준다', '보여 준다', '거른다', '거르기', '대화 상자', ...cfg.bannedWords, ...glossaryWords])].filter(Boolean)
const scan = (where, text) => text.split('\n').forEach((l, i) => {
  const plain = l.replace(/「[^」]*」/g, '')
  for (const w of words) if (plain.includes(w)) fix.push(`${where}:${i + 1} 쓰지 않는 표현 「${w}」`)
})
// 용어집에는 쓰지 않는 말이 예시로 들어 있어 뺍니다
const gl = src.search(/^\s*"glossary"\s*:/m)
scan(name, gl < 0 ? src : src.slice(0, gl))

// 3. 다른 제품의 이름이 남았는지. 다른 기획서를 본떠 만들 때 생깁니다
const leftover = (where, text) => text.split('\n').forEach((l, i) => { for (const w of cfg.otherProducts) if (l.includes(w)) fix.push(`${where}:${i + 1} 다른 제품의 이름 「${w}」`) })
leftover(name, src)
leftover('화면 틀 설정', JSON.stringify(cfg.shell)); leftover('Figma 설정', JSON.stringify(cfg.figma))

// 4. 화면 목록, 메뉴, 화면설계서, 상세 문서가 서로 맞는지
// menu.extra 가 빈 배열(항목 없음)이면 없는 것으로 봅니다. 그림 · 문서 코드도 같은 경우 아무것도 그리지 않습니다
const extra = Array.isArray(deck.menu.extra) && !deck.menu.extra.length ? null : deck.menu.extra
const menu = new Set([...deck.menu.groups, extra || { items: [] }].flatMap((g) => g.items.map((i) => i[1])))
for (const id of menu) if (!listed.has(id)) fix.push(`${id}: 메뉴 구조에 있지만 화면 목록에 없습니다`)
const seenId = new Set()
for (const [, id] of deck.screens) {
  if (seenId.has(id)) fix.push(`${id}: 화면 목록에 두 번 있습니다`)
  seenId.add(id)
  const specs = deck.specs.filter((x) => x.id === id)
  if (!cfg.pattern.test(id)) fix.push(`${id}: 화면 ID 규칙(${cfg.pattern.source})과 다릅니다`)
  if (!menu.has(id)) fix.push(`${id}: 메뉴 구조에 없습니다`)
  if (!specs.length) fix.push(`${id}: 화면설계서(specs)가 없습니다`)
  if (!cfg.details) continue
  if (!fs.existsSync(detail(id))) { fix.push(`${id}: ${id}.md 가 없습니다`); continue }
  const t = readText(detail(id))
  scan(id + '.md', t); leftover(id + '.md', t)
  // 설명을 뺀 실제 주소(/…)만 비교합니다
  const urls = (v) => [...new Set(String(v).match(/\/[a-z][\w\-/:]*/g) || [])].sort().join(' ')
  const p = (/^- 경로: (.+)$/m.exec(t) || [])[1]
  if (p && specs[0] && urls(p) !== urls(specs[0].path)) look.push(`${id}: 주소가 다릅니다. deck 「${specs[0].path}」, md 「${p}」`)
}
for (const f of details) if (!listed.has(f.slice(0, -3))) fix.push(`${f}: 화면 목록에 없습니다`)
if (!cfg.details) skip.push('화면 상세 문서 비교: docs.details 설정이 없음')
for (const s of deck.specs) if (s.source && !fs.existsSync(cfg.fromRoot(s.source))) fix.push(`${s.id} ${s.page}: 상세 문서 ${s.source} 가 없습니다`)
// 정책 번호가 이어지는지. 없는 정책을 가리키면 고칠 것, 아무도 가리키지 않는 정책은 확인할 것입니다(버전 관리 · 용어집은 뺍니다)
const pids = new Set((deck.policies || []).map((x) => x.id)), used = new Set()
const refs = (where, t) => { for (const m of String(t).matchAll(/\bP-\d+\b/g)) { used.add(m[0]); if (!pids.has(m[0])) fix.push(`${where}: 없는 정책 ${m[0]}을 가리킵니다`) } }
for (const s of deck.specs) refs(`${s.id} ${s.page}`, JSON.stringify(s))
for (const f of deck.flows || []) refs(`${f.id}`, JSON.stringify(f))
for (const k of ['permissions', 'validations', 'questions', 'screens', 'screenDocs']) if (deck[k]) refs(k, JSON.stringify(deck[k]))
if (cfg.details) for (const f of details) refs(f, readText(path.join(cfg.details, f)))
for (const id of pids) if (!used.has(id)) look.push(`${id}: 이 정책을 가리키는 화면 · 흐름이 없습니다`)

const no = ids.filter((i) => !listed.has(i))
if (no.length) fix.push(`화면 목록에 없는 ID: ${no.join(', ')}`)

// 5. 「」 문구가 실제 화면 코드에 있는지. 값이 끼는 문구(이름, 건수)는 못 찾을 수 있어 확인만 요청합니다
const SKIP_DIR = new Set(['node_modules', 'dist', 'build', 'out', 'target', 'Pods', 'DerivedData', 'coverage'])
function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (e.name.startsWith('.') || (e.isDirectory() && SKIP_DIR.has(e.name))) return []
    const p = path.join(dir, e.name)
    return e.isDirectory() ? walk(p) : e.isFile() && cfg.uiExt.some((x) => e.name.endsWith(x)) ? [p] : []
  })
}
const missing = [...cfg.ui, ...cfg.server].filter((d) => !fs.existsSync(d))
for (const d of missing) fix.push(`source 설정의 ${slash(path.relative(cfg.root, d))} 가 없습니다`)
if (!cfg.ui.length) skip.push('화면 문구 대조: 소스가 없는 제품(source.ui 설정이 없음)')
else if (!ids.length) skip.push('화면 문구 대조: 화면 ID 를 주면 검사합니다')
else {
  const code = cfg.ui.filter((d) => fs.existsSync(d)).flatMap(walk).map(readText).join('\n').replace(/\s+/g, '')
  // 문구마다 나온 곳을 모두 모읍니다. 처음 한 곳만 남기면 여러 화면을 함께 검사할 때 뒤 화면이 빠집니다
  const seen = new Map()
  const collect = (where, t) => { for (const m of String(t).matchAll(/「([^「」]+)」/g)) { const w = seen.get(m[1]) || []; if (!w.includes(where)) w.push(where); seen.set(m[1], w) } }
  for (const id of ids) {
    for (const s of deck.specs.filter((x) => x.id === id)) { for (const n of s.notes) collect(`${id} ${s.page} ${n.no}번`, n.d); s.checks.forEach((c) => collect(`${id} ${s.page} 확인 사항`, c)) }
    if (cfg.details && fs.existsSync(detail(id))) collect(id + '.md', readText(detail(id)))
    for (const r of [...deck.validations.required, ...deck.validations.check]) if (r.at === id) collect(`${id} 필수값 표`, `「${r.m}」 ${r.r}`)
  }
  const notFound = []
  for (const [q, wheres] of seen) {
    if (/확인 필요|별도 오류 문구 없음/.test(q)) continue
    const parts = q.split(/[….]{2,}|…|\bN\b|\{[^}]*\}/).map((x) => x.replace(/\s+/g, '')).filter((x) => x.length > 1)
    if (parts.length && !parts.every((x) => code.includes(x))) for (const where of wheres) notFound.push(`${where}: 화면 코드에서 「${q}」를 찾지 못했습니다`)
  }
  // 화면 ID 순서로 묶어 알립니다
  const order = new Map(ids.map((id, i) => [id, i])), key = (x) => order.get((x.match(/SCR-[\w-]+?(?=[ .:])/) || [])[0]) ?? 1e9
  look.push(...notFound.sort((x, y) => key(x) - key(y)))
}

const print = (t, a) => console.log(`\n${t} ${a.length}건${a.length ? '\n- ' + a.join('\n- ') : ''}`)
const checked = cfg.ui.length && ids.length ? ids.filter((i) => listed.has(i)).length : 0
const summary = `고칠 것 ${fix.length}건 · 확인할 것 ${look.length}건 · 검사하지 않은 것 ${skip.length}건 · 문구 대조한 화면 ${checked}/${listed.size}`
console.log('\n' + summary)
print('고칠 것', fix); print('확인할 것', look)
if (skip.length) print('검사하지 않은 것', skip)
if (reportFile) {
  const sec = (t, a, box) => [`## ${t} ${a.length}건`, '', ...(a.length ? a.map((x) => `- ${box ? '[ ] ' : ''}${x}`) : ['- 없음']), '']
  const md = [`# 기획서 검수 결과`, '', `- 기획서: ${slash(path.relative(cfg.root, cfg.deck))} ${(deck.meta || {}).version || ''}`.trimEnd(),
    `- 판정: ${fix.length ? '**불통과**(고칠 것이 있음)' : '고칠 것 없음. 확인할 것을 모두 보면 통과'}`, `- ${summary}`, '',
    ...sec('고칠 것', fix, true), ...sec('확인할 것', look, true), ...(skip.length ? sec('검사하지 않은 것', skip) : []),
    '## 눈으로 볼 것', '', '글 겹침과 번호 가림은 검사로 찾지 못합니다. 바뀐 장을 이미지로 만들어 봅니다.', '',
    '```bash', `node <스킬 폴더>/scripts/render.cjs --config ${slash(path.relative(cfg.root, path.join(path.dirname(cfg.deck), 'planning.config.json')))} <결과.png> <화면 ID 또는 장 이름 ...>`, '```']
  fs.mkdirSync(path.dirname(reportFile), { recursive: true }); fs.writeFileSync(reportFile, md.join('\n') + '\n')
  console.log(`\n검수 결과를 저장했습니다: ${reportFile}`)
}
process.exitCode = fix.length ? 1 : 0
