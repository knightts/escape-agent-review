// 실행: node <스킬 폴더>/scripts/build.cjs [--config <planning.config.json>] [--only md|preview|figma]
// deck.json 을 검사하고 preview.html, svg/, deck.md, glossary.md, figma-plugin/ 을 만듭니다. 설치할 것은 없습니다(Node 18 이상).
const fs = require('fs'), path = require('path')
const { build, toSvg, flowEdge } = require('./lib/layout.cjs')
const { mark } = require('./lib/changes.cjs')
const { toMarkdown, glossaryMarkdown } = require('./lib/markdown.cjs')
const { toPreview } = require('./lib/preview.cjs')
const { toManual, withFlowMore, withMore, flowMoreVers } = require('./lib/manual.cjs')
const { MARK, checkDocs, detailMarkdown } = require('./lib/details.cjs')
const { load, takeConfigArg, readText, readJson, slash, stop } = require('./lib/config.cjs')

const ASSETS = path.join(__dirname, '../assets/figma-plugin')
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')

/** 번호, 정책 ID, 화면 ID, 인터페이스 ID 가 서로 맞는지 봅니다. */
function links(cfg, deck, bad) {
  const pol = new Set(deck.policies.map((p) => p.id)), scr = new Set(deck.screens.map((s) => s[1]))
  let ifs = null
  if (cfg.apiMap) {
    if (fs.existsSync(cfg.apiMap)) ifs = new Set(readText(cfg.apiMap).split('\n').map((l) => l.split('\t')[0]))
    else bad.push(`${cfg.show(cfg.apiMap)} 가 없어 인터페이스 ID 를 검사하지 못했습니다`)
  }
  const ids = new Set()
  for (const s of deck.specs) {
    const at = `${s.id} ${s.page}`
    const marks = s.frames.flatMap((f) => f.els.filter((e) => e.n).map((e) => e.n)).sort((a, b) => a - b)
    const notes = s.notes.map((n) => n.no).sort((a, b) => a - b)
    if (marks.join() !== notes.join()) bad.push(`${at}: 번호 표식 [${marks}] 과 설명 [${notes}] 이 다릅니다`)
    if (!scr.has(s.id)) bad.push(`${at}: 화면 목록에 없습니다`)
    for (const n of s.notes) {
      if (ids.has(n.id)) bad.push(`${at}: 요소 ID ${n.id} 가 겹칩니다`)
      ids.add(n.id)
      for (const p of n.p || []) if (!pol.has(p)) bad.push(`${at}: 정책 ${p} 이 없습니다`)
      for (const t of n.to || []) if (!scr.has(t)) bad.push(`${at}: 화면 ${t} 이 없습니다`)
    }
    if (ifs) for (const i of s.apis) if (!ifs.has(i)) bad.push(`${at}: 인터페이스 ${i} 이 없습니다`)
  }
  for (const x of [{ ...deck.menu, id: '메뉴 구조' }, ...deck.flows, ...deck.specs]) if (x.confirmed !== undefined && !cfg.changes.some((v) => v.version === x.confirmed)) bad.push(`${x.id}: confirmed 「${x.confirmed}」 이 changes.versions 에 없습니다`)
  for (const x of [...deck.flows, ...deck.policies, ...deck.specs]) if (x.todo !== undefined && !(Array.isArray(x.todo) && x.todo.every((t) => typeof t === 'string' && t.trim()))) bad.push(`${x.id}: todo 는 빈칸이 아닌 글의 목록이어야 합니다`)
  for (const f of deck.flows) for (const p of f.policies) if (!pol.has(p)) bad.push(`${f.id}: 정책 ${p} 이 없습니다`)
  for (const f of deck.flows) f.edges.forEach((e, i) => { for (const m of flowEdge(f, e).bad) bad.push(`${f.id}: ${i + 1}번째 화살표: ${m}`) })
  for (const r of [...deck.validations.required, ...deck.validations.check]) if (!scr.has(r.at)) bad.push(`필수값: 화면 ${r.at} 이 없습니다`)
  for (const s of deck.screens) for (const t of s[4].split(', ').filter(Boolean)) if (!scr.has(t)) bad.push(`화면 목록 ${s[1]}: 연관 화면 ${t} 이 없습니다`)
}

/** 변경 표시에 쓸 이전 정본을 읽습니다. 하나라도 읽을 수 없으면 표시하지 않고 알립니다 */
function versions(cfg, deck, bad) {
  const was = bad.length, last = cfg.changes[cfg.changes.length - 1]
  if (last && last.version !== deck.meta.version) bad.push(`변경 표시: changes.versions 의 마지막 버전(${last.version})이 deck.json 의 버전(${deck.meta.version})과 다릅니다`)
  const vers = cfg.changes.map(({ base, ...v }) => {
    if (!fs.existsSync(base)) { bad.push(`변경 표시: ${v.tag} 의 이전 정본 ${cfg.show(base)} 이 없습니다`); return null }
    const old = readJson(base)
    try { build(old, cfg.shell, cfg.layout) } catch (e) { bad.push(`변경 표시: ${cfg.show(base)} 로 장을 만들지 못했습니다(${e.message})`); return null }
    return { ...v, deck: old }
  })
  return bad.length > was ? [] : vers
}

/** 화면 틀 설정은 deck.json 에 없으므로 플러그인 코드에 넣어 둡니다. */
function plugin(cfg, vers) {
  const out = path.join(cfg.out, 'figma-plugin'), { pluginName, pageName, pluginId, manualView } = cfg.figma
  fs.mkdirSync(out, { recursive: true })
  const put = { shell: cfg.shell, pageName, product: cfg.product, ...(manualView ? { manualView } : {}), ...(Object.keys(cfg.layout).length ? { layout: cfg.layout } : {}), ...(vers.length ? { changes: vers } : {}) }
  fs.writeFileSync(path.join(out, 'code.js'), `const PLANNING = ${JSON.stringify(put)};\n${readText(path.join(__dirname, 'lib/layout.cjs'))}\n${vers.length ? ';' + readText(path.join(__dirname, 'lib/changes.cjs')) + '\n' : ''}${manualView ? ';' + readText(path.join(__dirname, 'lib/reader.cjs')) + '\n' : ''}${readText(path.join(ASSETS, 'plugin-runtime.js'))}`)
  fs.writeFileSync(path.join(out, 'ui.html'), readText(path.join(ASSETS, 'ui.html')).replace(/\{\{pluginName\}\}/g, () => esc(pluginName)).replace(/\{\{pageName\}\}/g, () => esc(pageName))
    .replace('{{view}}', () => (manualView ? '<p>고객용입니다. 미리보기의 「더보기」는 가져오지 않습니다.</p>\n    <label class="changes"><input id="review" type="checkbox">검토용 장 포함(본문 위에 따로 놓음)</label>\n    ' : ''))
    .replace('{{changes}}', () => (vers.length ? '<label class="changes"><input id="changes" type="checkbox">변경 표시 포함</label>\n    ' : '')))
  fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify({
    name: pluginName, ...(pluginId ? { id: String(pluginId) } : {}), api: '1.0.0', main: 'code.js', ui: 'ui.html', editorType: ['figma'], documentAccess: 'dynamic-page',
    networkAccess: { allowedDomains: ['none'], reasoning: '사용자가 고른 로컬 deck.json만 읽고 외부 통신을 하지 않습니다.' },
  }, null, 2) + '\n')
}

/** screenDocs 가 있는 화면의 상세 문서를 만듭니다. 사람이 쓴 파일은 덮어쓰지 않고 알립니다. */
function details(cfg, deck, bad) {
  fs.mkdirSync(cfg.details, { recursive: true })
  const ids = new Set(deck.screens.map((s) => s[1]))
  for (const id of Object.keys(deck.screenDocs || {})) {
    if (!ids.has(id)) continue
    const file = path.join(cfg.details, id + '.md')
    if (fs.existsSync(file) && !readText(file).startsWith(MARK)) { bad.push(`${id}.md: 사람이 쓴 파일이라 덮어쓰지 않았습니다. show.cjs ${id} --md 결과와 비교한 뒤 지우고 다시 만드세요`); continue }
    fs.writeFileSync(file, detailMarkdown(deck, id, { from: cfg.show(cfg.deck), sections: cfg.sections }))
  }
}

/** 만든 장 수와 고칠 것을 돌려줍니다. only 를 주면 그 결과물만 만듭니다. */
function run(cfg, only) {
  const deck = readJson(cfg.deck), bad = [], at = (f) => path.join(cfg.out, f)
  links(cfg, deck, bad)
  const shape = checkDocs(deck), want = (k) => !only || only === k
  bad.push(...shape)
  const vers = versions(cfg, deck, bad)
  const pages = build(deck, cfg.shell, cfg.layout), keys = new Set()
  for (const p of pages) { if (keys.has(p.key)) bad.push(`장 이름표 ${p.key} 가 겹칩니다`); keys.add(p.key) }
  for (const p of pages) for (const o of p.overflow) bad.push(`${p.name}: 넘침 「${o}」`)

  // 파일 이름에는 영문과 숫자만 씁니다. 맥과 윈도우가 한글 파일 이름을 다르게 저장할 수 있습니다
  // 이 도구가 만든 폴더(index.json 이 있음)만 지웁니다. 설정을 잘못 적어 남의 그림을 지우지 않게 합니다
  if (want('preview') && fs.existsSync(at('svg')) && fs.readdirSync(at('svg')).length && !fs.existsSync(at('svg/index.json'))) stop(`${cfg.show(at('svg'))} 에 이 도구가 만들지 않은 파일이 있습니다. docs.out 을 다른 폴더로 바꾸세요.`)
  if (want('preview')) {
    fs.rmSync(at('svg'), { recursive: true, force: true })
    fs.mkdirSync(at('svg'), { recursive: true })
  }
  const svgs = pages.map((p, i) => {
    const no = String(i).padStart(2, '0'), tail = p.key.replace(/[^A-Za-z0-9-]+/g, '_').replace(/^_+|_+$/g, '')
    const s = { no, key: p.key, name: p.name, svg: toSvg(p), file: `svg/${no}${tail ? '_' + tail : ''}.svg` }
    if (want('preview')) fs.writeFileSync(at(s.file), s.svg)
    return s
  })
  if (want('preview')) fs.writeFileSync(at('svg/index.json'), JSON.stringify(svgs.map(({ key, name, file }) => ({ key, name, file })), null, 1) + '\n')
  // 변경 표시는 미리보기에만 넣습니다. svg/ 와 deck.md 의 그림에는 넣지 않습니다
  const marked = vers.length ? mark(build, deck, vers, cfg.shell, cfg.layout) : pages.map((p) => ({ ...p, vers: [], marks: 0 }))
  if (want('preview')) {
    let html
    if (cfg.manualPreview) { const m = toManual(deck, cfg.shell, esc, cfg.layout, vers); html = m.html; bad.push(...m.bad) }
    else {
      html = toPreview(deck.meta.title, vers.length ? svgs.map((s, i) => ({ ...s, svg: toSvg(marked[i]), vers: cfg.layout.flowPoliciesInMore ? withMore(vers, marked[i].vers, flowMoreVers(deck, vers, s.key)) : marked[i].vers })) : svgs, esc, vers.length > 0)
      if (cfg.layout.flowPoliciesInMore) html = withFlowMore(html, deck, svgs, esc, vers)
    }
    fs.writeFileSync(at('preview.html'), html)
  }

  // 이어진 장은 이름 뒤에 (2) 처럼 번호가 붙습니다
  const svgOf = (name) => {
    const hit = svgs.filter((s) => s.name === name || s.name.startsWith(`${name} (`)).map((s) => `./${s.file}`)
    if (!hit.length) bad.push(`deck.md: 「${name}」 그림이 없습니다`)
    return hit
  }
  const up = (p) => { const r = slash(path.relative(cfg.out, p)); return r.startsWith('.') ? r : './' + r }
  // 스킬이 저장소 밖에 있으면 내 컴퓨터의 경로가 문서에 남지 않게 합니다
  const mine = path.relative(cfg.root, __filename), self = path.isAbsolute(mine) || mine.startsWith('..') ? '<스킬 폴더>/scripts/build.cjs' : slash(mine)
  const info = { from: cfg.show(cfg.deck), dir: cfg.show(cfg.dir), cmd: `node ${self} --config ${cfg.show(cfg.file)}`, linkOf: (s) => up(cfg.fromRoot(s)), todoPage: !!cfg.layout.todoPage }
  if (want('md')) {
    fs.writeFileSync(at('deck.md'), toMarkdown(deck, svgOf, bad, info))
    if (deck.glossary) fs.writeFileSync(at('glossary.md'), glossaryMarkdown(deck.glossary, info))
    if (cfg.detailsMode === 'generate' && !shape.length) details(cfg, deck, bad)
  }
  if (want('figma')) plugin(cfg, vers)
  const hit = marked.filter((p) => p.marks)
  return { count: pages.length, bad, deck, changes: vers.length ? `변경 표시: ${hit.length}장 ${hit.reduce((a, p) => a + p.marks, 0)}곳(${vers.map((v) => v.tag).join(', ')})` : '' }
}

module.exports = { run }
if (require.main === module) {
  const { file, rest } = takeConfigArg(process.argv.slice(2))
  let only
  if (rest[0] === '--only' && ['md', 'preview', 'figma'].includes(rest[1])) only = rest.splice(0, 2)[1]
  if (rest.length) { console.error('모르는 인자: ' + rest.join(' ')); process.exit(2) }
  const r = run(load(file), only)
  console.log(`${r.count}장을 만들었습니다.`)
  if (r.changes) console.log(r.changes)
  if (r.bad.length) { console.log('고칠 것 ' + r.bad.length + '건\n- ' + r.bad.join('\n- ')); process.exitCode = 1 }
}
