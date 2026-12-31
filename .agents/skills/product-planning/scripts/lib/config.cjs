// planning.config.json 을 찾아 읽고, 모든 위치를 절대 경로로 바꿉니다.
// 설정 파일에는 「/」로 구분한 상대 경로만 적으므로 윈도우와 맥에서 같은 파일을 씁니다.
const fs = require('fs'), path = require('path')
const { SECTIONS } = require('./details.cjs')

const NAME = 'planning.config.json'
const UI_EXT = ['.tsx', '.ts', '.jsx', '.js', '.vue', '.svelte', '.html', '.dart', '.swift', '.kt', '.java', '.xml', '.strings', '.json', '.properties']
const stop = (m) => { console.error(m); process.exit(2) }
/** 메모장 등이 붙이는 BOM 과 윈도우 줄바꿈을 없앱니다. */
const readText = (f) => fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n')
const readJson = (f) => { try { return JSON.parse(readText(f)) } catch (e) { return stop(`${f} 형식 오류: ${e.message}`) } }
/** 변경 표시의 색을 적지 않았을 때 쓰는 색. 버전 순서대로 씁니다 */
const COLORS = ['#FFB700', '#15803D', '#1D4ED8', '#7E22CE', '#C2410C']
/** 바탕색 위에서 잘 보이는 글자색 */
const inkOn = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.18 ? '#1A1A1A' : '#FFFFFF' }
const slash = (p) => p.split(path.sep).join('/')

/** --config <파일> 을 떼어 내고 나머지 인자를 돌려줍니다. */
function takeConfigArg(argv) {
  const i = argv.indexOf('--config')
  if (i < 0) return { rest: argv }
  if (!argv[i + 1]) stop('--config 뒤에 설정 파일 위치를 적으세요')
  return { file: argv[i + 1], rest: [...argv.slice(0, i), ...argv.slice(i + 2)] }
}

/** 제품마다 폴더를 나누면 planning/<제품>/ 에 있으므로 한 단계 아래도 봅니다. */
function find(cwd) {
  const sub = (d) => { const at = path.join(cwd, d); return fs.existsSync(at) ? fs.readdirSync(at, { withFileTypes: true }).filter((x) => x.isDirectory()).map((x) => `${d}/${x.name}`) : [] }
  const hit = ['', 'planning', 'docs', 'docs/planning', ...sub('planning'), ...sub('docs/planning')].map((d) => path.join(cwd, d, NAME)).filter((f) => fs.existsSync(f))
  if (hit.length > 1) stop(`설정 파일이 여러 개입니다. --config 로 하나를 고르세요.\n- ${hit.map((f) => slash(path.relative(cwd, f))).join('\n- ')}`)
  return hit[0]
}

function load(file, cwd = process.cwd()) {
  const at = file ? path.resolve(cwd, file) : find(cwd)
  if (!at || !fs.existsSync(at)) stop(`${NAME} 을 찾지 못했습니다. init.cjs 로 만들거나 --config 로 위치를 적으세요.`)
  const c = readJson(at), bad = []
  const str = (v, n) => { if (typeof v !== 'string' || !v.trim()) bad.push(`${n} 은 비울 수 없는 글입니다`) }
  const rel = (v, n) => { if (/^([A-Za-z]:|[\\/~])/.test(v) || v.includes('\\')) bad.push(`${n} 은 「/」로 구분한 상대 경로로 적습니다: ${v}`) }
  const known = (o, keys, n) => Object.keys(o || {}).forEach((k) => { if (!keys.includes(k) && k !== '$comment') bad.push(`모르는 설정 ${n}${k}`) })
  known(c, ['product', 'root', 'docs', 'screenId', 'shell', 'source', 'figma', 'check', 'changes'], '')
  const docs = c.docs || {}, sid = c.screenId || {}, shell = c.shell || {}, src = c.source || {}, figma = c.figma || {}, check = c.check || {}, changes = c.changes || {}
  known(docs, ['deck', 'out', 'details', 'detailsMode', 'sections', 'manualPreview', 'flowPoliciesInMore', 'todoPage'], 'docs.'); known(sid, ['pattern', 'groups'], 'screenId.')
  known(shell, ['logo', 'tabs', 'title', 'navBack', 'navTitle', 'navSubtitle'], 'shell.')
  known(src, ['ui', 'uiExtensions', 'apiMap', 'server'], 'source.'); known(figma, ['pluginName', 'pageName', 'pluginId', 'manualView'], 'figma.')
  known(check, ['bannedWords', 'otherProducts'], 'check.')
  known(changes, ['versions'], 'changes.')
  str(c.product, 'product')
  const vers = changes.versions === undefined ? [] : changes.versions
  if (!Array.isArray(vers) || vers.some((v) => !v || typeof v !== 'object')) stop(`${at} 을 고치세요.\n- changes.versions 는 { version, base, color } 의 목록입니다`)
  vers.forEach((v, i) => {
    const n = `changes.versions[${i}].`
    known(v, ['version', 'base', 'color'], n); str(v.version, n + 'version'); str(v.base, n + 'base')
    if (typeof v.base === 'string') rel(v.base, n + 'base')
    if (v.color !== undefined && !/^#[0-9A-Fa-f]{6}$/.test(v.color)) bad.push(`${n}color 는 #15803D 같은 색입니다`)
    if (vers.findIndex((x) => x.version === v.version) !== i) bad.push(`${n}version 이 겹칩니다: ${v.version}`)
  })
  if (docs.detailsMode !== undefined && !['manual', 'generate'].includes(docs.detailsMode)) bad.push('docs.detailsMode 는 manual 또는 generate 입니다')
  if (docs.manualPreview !== undefined && typeof docs.manualPreview !== 'boolean') bad.push('docs.manualPreview 는 true 또는 false 입니다')
  if (figma.manualView !== undefined && typeof figma.manualView !== 'boolean') bad.push('figma.manualView 는 true 또는 false 입니다')
  if (figma.manualView === true && docs.manualPreview !== true) bad.push('figma.manualView 를 true 로 하려면 docs.manualPreview 도 true 로 적습니다. 미리보기에서 확인한 본문과 같은 내용을 Figma 로 보냅니다')
  if (docs.flowPoliciesInMore !== undefined && typeof docs.flowPoliciesInMore !== 'boolean') bad.push('docs.flowPoliciesInMore 는 true 또는 false 입니다')
  if (docs.todoPage !== undefined && typeof docs.todoPage !== 'boolean') bad.push('docs.todoPage 는 true 또는 false 입니다')
  if (docs.detailsMode === 'generate' && docs.details === undefined) bad.push('docs.detailsMode 가 generate 면 docs.details 를 적습니다')
  if (docs.sections !== undefined && (!Array.isArray(docs.sections) || !docs.sections.length || docs.sections.some((x) => !SECTIONS.includes(x)))) bad.push(`docs.sections 는 ${SECTIONS.join(', ')} 가운데 고른 목록입니다`)
  const lists = { 'shell.tabs': shell.tabs, 'source.ui': src.ui, 'source.server': src.server, 'source.uiExtensions': src.uiExtensions, 'check.bannedWords': check.bannedWords, 'check.otherProducts': check.otherProducts }
  for (const [n, v] of Object.entries(lists)) if (v !== undefined && (!Array.isArray(v) || v.some((x) => typeof x !== 'string'))) bad.push(`${n} 은 글 목록입니다`)
  if (bad.length) stop(`${at} 을 고치세요.\n- ${bad.join('\n- ')}`)

  const paths = { root: c.root || '.', 'docs.deck': docs.deck || 'deck.json', 'docs.out': docs.out || '.', 'docs.details': docs.details, 'source.apiMap': src.apiMap }
  for (const [n, v] of Object.entries(paths)) if (v !== undefined) rel(v, n)
  ;[...(src.ui || []), ...(src.server || [])].forEach((v) => rel(v, 'source'))
  let pattern
  try { pattern = new RegExp(sid.pattern || '^SCR-\\d{2}-\\d{3}$') } catch (e) { bad.push(`screenId.pattern 이 올바르지 않습니다: ${e.message}`) }
  if (bad.length) stop(`${at} 을 고치세요.\n- ${bad.join('\n- ')}`)

  // docs 는 설정 파일 기준, source 와 deck.json 안의 source 는 root 기준입니다
  const dir = path.dirname(at), root = path.resolve(dir, paths.root), here = (v) => path.resolve(dir, v), fromRoot = (v) => path.resolve(root, v)
  return {
    file: at, dir, root, product: c.product.trim(),
    deck: here(paths['docs.deck']), out: here(paths['docs.out']), details: docs.details === undefined ? null : here(docs.details),
    detailsMode: docs.detailsMode || 'manual', sections: docs.sections || SECTIONS,
    manualPreview: !!docs.manualPreview, layout: { ...(docs.flowPoliciesInMore ? { flowPoliciesInMore: true } : {}), ...(docs.todoPage ? { todoPage: true } : {}) }, pattern, groups: sid.groups || {}, shell: { logo: c.product.trim(), ...shell },
    ui: (src.ui || []).map(fromRoot), server: (src.server || []).map(fromRoot), uiExt: src.uiExtensions || UI_EXT, apiMap: src.apiMap ? fromRoot(src.apiMap) : null,
    figma: { pluginName: figma.pluginName || `${c.product.trim()} 화면설계서 가져오기`, pageName: figma.pageName || `${c.product.trim()} 화면설계서`, pluginId: figma.pluginId, manualView: !!figma.manualView },
    changes: vers.map((v, i) => { const color = v.color || COLORS[i % COLORS.length]; return { version: v.version, tag: 'v' + v.version, base: here(v.base), color, ink: inkOn(color) } }),
    bannedWords: check.bannedWords || [], otherProducts: check.otherProducts || [],
    show: (p) => slash(path.relative(root, p)) || '.', fromRoot,
  }
}

module.exports = { NAME, load, takeConfigArg, readText, readJson, slash, stop }
