// 실행: node <스킬 폴더>/tests/run.cjs [--keep <폴더>]
// 임시 폴더에 가상의 제품을 만들어 스크립트를 시험합니다. 새 컴퓨터(윈도우, 맥)에서 한 번 실행해 봅니다.
const fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process')
const S = path.join(__dirname, '../scripts'), keep = process.argv[2] === '--keep' ? path.resolve(process.argv[3]) : null
const tmp = keep || fs.mkdtempSync(path.join(os.tmpdir(), 'planning-'))
let pass = 0, fail = 0
const ok = (name, cond, more = '') => { cond ? pass++ : fail++; console.log(`${cond ? '통과' : '실패'}  ${name}${cond ? '' : '\n' + more}`) }
const run = (cwd, script, ...args) => { const r = spawnSync(process.execPath, [path.join(S, script), ...args], { cwd, encoding: 'utf8' }); return { code: r.status, out: r.stdout + r.stderr } }
const read = (f) => fs.readFileSync(f, 'utf8'), write = (f, t) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t) }
const edit = (f, fn) => { const o = JSON.parse(read(f)); fn(o); write(f, JSON.stringify(o, null, 2)) }

/** 문서에 적은 예시와 같은 모양의 작은 기획서 */
const fill = (d) => {
  d.menu.groups = [{ t: '예약', note: '직원', items: [['예약 목록', 'SCR-01-001']] }]
  d.screens = [['예약', 'SCR-01-001', '예약 목록', '오늘의 예약을 확인', '', '초안']]
  d.policies = [{ g: '예약', id: 'P-01', m: '취소', d: '방문 하루 전까지 취소할 수 있다.', s: '초안' }]
  d.permissions = { roles: ['점장', '직원'], acts: ['보기', '만들기', '수정', '삭제'], rows: [{ g: '예약', m: '예약', v: ['OOOO', 'OOOX'], n: '' }] }
  d.validations.required = [{ s: '이름 없이 저장', m: '이름을 입력해 주세요.', r: '저장하지 않고 문구를 표시', at: 'SCR-01-001' }]
  d.flows = [{ id: 'FLOW-01', title: '예약하기', screens: 'SCR-01-001 예약 목록', policies: ['P-01'],
    nodes: [{ id: 'a', k: 'start', x: 60, y: 60, w: 220, h: 64, t: '예약 목록 열기' }, { id: 'b', k: 'if', x: 360, y: 22, w: 220, h: 140, t: '빈 시간이\n있는가?' }, { id: 'c', k: 'end', x: 680, y: 60, w: 220, h: 64, t: '예약 완료' }],
    edges: [{ p: [[280, 92], [360, 92]] }, { p: [[580, 92], [680, 92]], t: 'Y', at: [620, 76] }] }]
  d.specs = [{ id: 'SCR-01-001', page: '기본', title: '예약 목록', path: '/reservations', menu: '예약 > 예약 목록', role: '직원 이상', purpose: '오늘 방문할 손님을 확인한다.',
    frames: [{ title: '기본 · 예약 있음', x: 20, y: 44, w: 1280, h: 836, shell: '예약', els: [
      { k: 'input', x: 80, y: 148, w: 320, h: 36, t: '이름 · 전화번호 검색', n: 1 }, { k: 'button', x: 1120, y: 148, w: 120, h: 36, t: '예약 등록', on: 1, n: 2 },
      { k: 'table', x: 80, y: 210, w: 1160, h: 108, cols: [['시간', 200], ['이름', 400], ['인원', 560]], rows: [['10:00', '손님 A', '2명'], ['14:00', '손님 B', '1명']] }] }],
    notes: [{ no: 1, id: 'reservation.search', t: '검색', d: '이름이나 전화번호 일부로 검색한다.', p: ['P-01'] }, { no: 2, id: 'reservation.create', t: '등록', d: '「예약 등록」 버튼을 누르면 입력 화면을 연다.' }],
    apis: [], checks: [] }]
}

// 1. 코드가 없는 새 제품. 폴더 이름에 한글과 빈칸을 넣어 봅니다
const a = path.join(tmp, '새 제품 (A)'); fs.mkdirSync(a, { recursive: true })
const dir = path.join(a, 'planning'), cfg = path.join(dir, 'planning.config.json'), deck = path.join(dir, 'deck.json')
let r = run(a, 'init.cjs', '--product', '책방 "예약" <A>')
ok('설정 파일과 빈 기획서를 만든다', r.code === 0 && fs.existsSync(cfg) && fs.existsSync(deck), r.out)
ok('이미 있으면 덮어쓰지 않는다', run(a, 'init.cjs', '--product', 'B').code === 2)
r = run(a, 'check.cjs')
ok('빈 기획서가 오류 없이 만들어진다', r.code === 0 && /고칠 것 0건/.test(r.out), r.out)
edit(cfg, (c) => { c.product = '책방 예약'; c.shell = { logo: '책방 예약', tabs: ['예약', '책', '손님'], title: '매장 이름' } })
edit(deck, fill)
r = run(a, 'check.cjs', 'SCR-01-001')
ok('내용을 채운 기획서가 검사를 통과한다', r.code === 0 && /고칠 것 0건/.test(r.out), r.out)
ok('소스가 없어 건너뛴 검사를 알린다', /소스가 없는 제품/.test(r.out), r.out)
const svg = fs.readdirSync(path.join(dir, 'svg')).filter((f) => f.endsWith('.svg'))
ok('그림 파일 이름은 영문과 숫자만 쓴다', svg.length > 8 && svg.every((f) => /^[\w-]+\.svg$/.test(f)), svg.join())
ok('결과 문서에 이 컴퓨터의 경로가 없다', !['deck.md', 'glossary.md', 'preview.html', 'figma-plugin/code.js'].some((f) => read(path.join(dir, f)).includes(os.homedir()) || read(path.join(dir, f)).includes(tmp)))
ok('결과 문서에 NaN, undefined 가 없다', !/NaN|undefined/.test(read(path.join(dir, 'preview.html')) + read(path.join(dir, 'deck.md'))))
{ // 목차의 링크와 장이 하나씩 짝이 맞고, 인터넷 없이 열리는지 봅니다
  const h = read(path.join(dir, 'preview.html')), all = (re) => [...h.matchAll(re)].map((m) => m[1]).join()
  ok('미리보기 목차와 장의 순서가 같다', all(/<a href="#(p\d+)"/g).length > 0 && all(/<a href="#(p\d+)"/g) === all(/<section id="(p\d+)"/g))
  ok('미리보기가 바깥 파일을 부르지 않는다', !/<link|@import|<(script|img)[^>]* src=/.test(h))
  let err = ''; try { new Function(h.match(/<script>([\s\S]*)<\/script>/)[1]) } catch (e) { err = String(e) }
  ok('미리보기 스크립트의 문법이 맞다', !err, err)
}
ok('플러그인 코드의 문법이 맞다', spawnSync(process.execPath, ['--check', path.join(dir, 'figma-plugin/code.js')]).status === 0)
{ // Figma 없이 배치 부분만 실행해 미리보기와 같은지 봅니다
  const { build } = require('../scripts/lib/layout.cjs'), vm = require('vm'), d = JSON.parse(read(deck))
  const calls = [], box = { figma: { showUI() {}, ui: { postMessage: (m) => calls.push(m) } }, __html__: '' }; box.globalThis = box
  vm.runInNewContext(read(path.join(dir, 'figma-plugin/code.js')) + '\n;globalThis.out = JSON.stringify(DeckLayout.build(globalThis.deck, PLANNING.shell))', Object.assign(box, { deck: d }))
  ok('플러그인과 미리보기의 배치가 같다', box.out === JSON.stringify(build(d, JSON.parse(read(cfg)).shell)))
}

// 2. 잘못을 찾는지
edit(cfg, (c) => { c.check = { bannedWords: ['손님분'], otherProducts: ['다른제품'] } })
edit(deck, (d) => { d.specs[0].purpose = '다른제품 손님분을 확인한다.'; d.specs[0].notes[0].no = 3; d.menu.groups[0].items.push(['없는 화면', 'SCR-01-009']) })
r = run(a, 'check.cjs')
for (const [n, re] of [['다른 제품의 이름', /다른 제품의 이름 「다른제품」/], ['쓰지 않는 표현', /쓰지 않는 표현 「손님분」/], ['번호 짝', /번호 표식/], ['화면 목록에 없는 메뉴', /SCR-01-009: 메뉴 구조에 있지만/]]) ok(`${n} 문제를 찾는다`, r.code === 1 && re.test(r.out), r.out)
edit(cfg, (c) => { c.docs.out = path.resolve(dir) }); ok('절대 경로 설정을 거부한다', run(a, 'build.cjs').code === 2)
edit(cfg, (c) => { c.docs.out = '..\\x' }); ok('「\\」 경로 설정을 거부한다', run(a, 'build.cjs').code === 2)
write(path.join(a, 'mine/svg/logo.svg'), '<svg/>'); edit(cfg, (c) => { c.docs.out = '../mine' })
ok('다른 사람이 만든 svg 폴더를 지우지 않는다', run(a, 'build.cjs').code === 2 && fs.existsSync(path.join(a, 'mine/svg/logo.svg')))
edit(cfg, (c) => { c.docs.out = '.'; delete c.check }); edit(deck, fill)

// 3. 코드가 있는 제품. 윈도우 메모장처럼 BOM 과 CRLF 로 저장해 봅니다
const b = path.join(tmp, 'b')
write(path.join(b, 'src/List.tsx'), '<button>예약 등록</button>')
ok('없는 소스 폴더를 거부한다', run(b, 'init.cjs', '--product', '책방', '--ui', 'nope').code === 2)
ok('소스 폴더를 설정에 적는다', run(b, 'init.cjs', '--product', '책방', '--ui', 'src').code === 0 && JSON.parse(read(path.join(b, 'planning/planning.config.json'))).source.ui[0] === 'src')
const bd = path.join(b, 'planning/deck.json'); edit(bd, fill)
edit(path.join(b, 'planning/planning.config.json'), (c) => { c.docs.details = 'screens' })
edit(bd, (d) => { d.specs[0].source = 'planning/screens/SCR-01-001.md'; d.specs[0].notes[0].d = '「없는 문구」를 표시한다.' })
ok('상세 문서가 없으면 알린다', /SCR-01-001\.md 가 없습니다/.test(run(b, 'check.cjs').out))
write(path.join(b, 'planning/screens/SCR-01-001.md'), '# 예약 목록\r\n\r\n- 경로: /reservations\r\n')
write(bd, '\uFEFF' + read(bd).replace(/\n/g, '\r\n'))
r = run(b, 'check.cjs', 'SCR-01-001')
ok('BOM 과 CRLF 파일을 읽는다', r.code === 0 && !/주소가 다릅니다/.test(r.out), r.out)
ok('화면 코드에 없는 문구만 알린다', /「없는 문구」를 찾지/.test(r.out) && !/「예약 등록」를 찾지/.test(r.out), r.out)
ok('상세 문서 링크가 맞다', read(path.join(b, 'planning/deck.md')).includes('](./screens/SCR-01-001.md)'))

// 3-0. --all 최종 검수: 모든 화면을 대조하고, 같은 문구도 화면마다 알리며, 없는 정책을 찾습니다
{
  const c = path.join(tmp, 'all'), cd = path.join(c, 'planning/deck.json')
  write(path.join(c, 'src/App.tsx'), '<button>예약 등록</button>'); run(c, 'init.cjs', '--product', '책방', '--ui', 'src')
  edit(cd, (d) => {
    fill(d); d.screens.push(['예약', 'SCR-01-002', '예약 상세', '예약 한 건을 확인', '', '초안']); d.menu.groups[0].items.push(['예약 상세', 'SCR-01-002'])
    const s2 = JSON.parse(JSON.stringify(d.specs[0])); Object.assign(s2, { id: 'SCR-01-002', title: '예약 상세', path: '/reservations/:id', menu: '예약 > 예약 상세' }); s2.notes.forEach((n) => { n.id += '-detail' }); d.specs.push(s2)
    d.specs[0].notes[0].d = s2.notes[0].d = '「같은 문구」를 표시한다.'
  })
  let x = run(c, 'check.cjs', '--all', '--report', 'out/review.md')
  ok('--all 은 화면 목록의 모든 화면을 대조한다', /문구 대조한 화면 2\/2/.test(x.out), x.out)
  ok('--all 은 같은 문구를 화면마다 알린다', /SCR-01-001 기본 1번: 화면 코드에서 「같은 문구」/.test(x.out) && /SCR-01-002 기본 1번: 화면 코드에서 「같은 문구」/.test(x.out), x.out)
  ok('--report 는 확인 칸이 있는 결과를 저장한다', x.code === 0 && fs.existsSync(path.join(c, 'out/review.md')) && /- \[ \] SCR-01-002/.test(read(path.join(c, 'out/review.md'))), x.out)
  ok('--report 뒤에 파일이 없으면 거부한다', run(c, 'check.cjs', '--report').code === 2)
  edit(cd, (d) => { d.specs[1].notes[0].p = ['P-99'] })
  x = run(c, 'check.cjs', '--all')
  ok('없는 정책을 가리키면 고칠 것으로 알린다', x.code === 1 && /SCR-01-002 기본: 없는 정책 P-99/.test(x.out), x.out)
  edit(cd, (d) => { d.specs[1].notes[0].p = ['P-01']; d.menu.extra = [] })
  x = run(c, 'check.cjs', '--all')
  ok('menu.extra 가 빈 배열이면 없는 것으로 본다', x.code === 0 && /고칠 것 0건/.test(x.out) && !/TypeError/.test(x.out), x.out)
}

// 3-1. 한 저장소에서 제품마다 폴더를 나눈 경우
const m = path.join(tmp, 'm'); fs.mkdirSync(m, { recursive: true })
run(m, 'init.cjs', '--product', '책방', '--dir', 'planning/shop')
ok('제품별 폴더의 설정 파일을 찾는다', run(m, 'check.cjs').code === 0 && JSON.parse(read(path.join(m, 'planning/shop/planning.config.json'))).root === '../..')
run(m, 'init.cjs', '--product', '도서관', '--dir', 'planning/library'); r = run(m, 'check.cjs')
ok('제품이 여러 개면 고르게 한다', r.code === 2 && /planning\/shop\/.*\n.*planning\/library\/|planning\/library\/[^\n]*\n.*planning\/shop\//.test(r.out), r.out)
ok('고른 제품만 만든다', run(m, 'check.cjs', '--config', 'planning/library/planning.config.json').code === 0 && fs.existsSync(path.join(m, 'planning/library/preview.html')))

// 3-2. 화면 상세 문서를 screenDocs 로 만드는 경우
{
  const p = path.join(tmp, 'gen'), pd = path.join(p, 'planning'), md = path.join(pd, 'screens/SCR-01-001.md')
  run(p.replace(/.*/, (x) => (fs.mkdirSync(x, { recursive: true }), x)), 'init.cjs', '--product', '책방')
  edit(path.join(pd, 'planning.config.json'), (c) => { c.docs.details = 'screens'; c.docs.detailsMode = 'generate' })
  edit(path.join(pd, 'deck.json'), (d) => { fill(d); d.screenDocs = { 'SCR-01-001': { flow: ['첫 단계'], layout: [['검색', '입력', '검색한다.', '항상']] } } })
  write(md, '# 손으로 쓴 문서\n')
  let g = run(p, 'build.cjs')
  ok('사람이 쓴 상세 문서는 덮어쓰지 않는다', g.code === 1 && read(md) === '# 손으로 쓴 문서\n', g.out)
  fs.rmSync(md); for (const f of ['svg', 'preview.html']) fs.rmSync(path.join(pd, f), { recursive: true, force: true }); g = run(p, 'build.cjs', '--only', 'md')
  ok('screenDocs 로 상세 문서를 만든다', g.code === 0 && /1\. 첫 단계/.test(read(md)) && /\| 검색 \| 입력 \|/.test(read(md)), g.out)
  ok('--only md 는 그림을 만들지 않는다', !fs.existsSync(path.join(pd, 'svg')) && !fs.existsSync(path.join(pd, 'preview.html')))
  g = run(p, 'show.cjs', 'SCR-01-001')
  ok('화면 하나만 읽는다', g.code === 0 && JSON.parse(g.out).screenDoc.flow[0] === '첫 단계' && !/frames/.test(g.out), g.out)
  edit(path.join(pd, 'deck.json'), (d) => { d.screenDocs['SCR-01-001'].layout = [['a']] })
  ok('screenDocs 모양이 틀리면 알린다', /layout 1번째 줄/.test(run(p, 'build.cjs').out))
  for (const [n, doc] of [['t 가 없는 흐름', { flow: [{ sub: ['a'] }] }], ['d 가 없는 API', { apis: [{ ids: ['IF-1'] }] }], ['null 화면 항목', null], ['목록이 아닌 sub', { memo: [{ t: 'a', sub: 'bc' }] }]]) {
    edit(path.join(pd, 'deck.json'), (d) => { d.screenDocs = { 'SCR-01-001': doc } })
    const before = read(md), x = run(p, 'build.cjs'), y = run(p, 'show.cjs', 'SCR-01-001', '--md')
    ok(`${n}: 오류 없이 알리고 문서를 바꾸지 않는다`, x.code === 1 && /screenDocs SCR-01-001/.test(x.out) && y.code === 2 && !/TypeError/.test(x.out + y.out) && read(md) === before, x.out + y.out)
  }
}

// 3-3. 매뉴얼 보기. 정책 내용을 한 문장으로 적고, 「개발 전」 문장에 마침표가 없어도 만듭니다
{
  const p = path.join(tmp, 'manual'), pd = path.join(p, 'planning'); fs.mkdirSync(p, { recursive: true })
  run(p, 'init.cjs', '--product', '책방')
  edit(path.join(pd, 'planning.config.json'), (c) => { c.docs.manualPreview = true })
  edit(path.join(pd, 'deck.json'), (d) => { fill(d); d.policies[0].d = '방문 하루 전까지 취소할 수 있다. 개발 전(지금은 전화로만 받는다)' })
  const g = run(p, 'build.cjs'), h = g.code === 0 ? read(path.join(pd, 'preview.html')) : ''
  ok('매뉴얼 보기가 한 문장 정책을 만든다', g.code === 0 && /class="more"/.test(h) && /P-01 취소: 방문 하루 전까지 취소할 수 있다\./.test(h), g.out)
  edit(path.join(pd, 'deck.json'), (d) => { d.policies[0].todo = ['문자로도 받는다']; d.specs[0].todo = ['검색을 더한다'] })
  const g2 = run(p, 'build.cjs'), h2 = read(path.join(pd, 'preview.html')), md = read(path.join(pd, 'deck.md'))
  ok('todo 를 「더보기」와 deck.md 에 TODO 로 넣는다', g2.code === 0 && /☐ P-01 취소: 문자로도 받는다/.test(h2) && /☐ 검색을 더한다/.test(h2) && md.includes('- [ ] P-01 취소: 문자로도 받는다') && md.includes('- [ ] 검색을 더한다'), g2.out)
  ok('마침표 없는 「개발 전」 문장을 「더보기」로 옮긴다', /개발 전\(지금은 전화로만 받는다\)<\/li>/.test(h) && !/감추지 못한/.test(g.out), g.out)
}

// 3-3-1. 흩어진 todo 를 표지 앞의 「할 일」 장에 모읍니다
{
  const p = path.join(tmp, 'todo-page'), pd = path.join(p, 'planning'), pc = path.join(pd, 'planning.config.json'); fs.mkdirSync(p, { recursive: true })
  run(p, 'init.cjs', '--product', '책방')
  edit(path.join(pd, 'deck.json'), (d) => { fill(d); d.policies[0].todo = ['문자로도 받는다']; d.specs[0].todo = ['검색을 더한다'] })
  const page = () => fs.readdirSync(path.join(pd, 'svg')).find((f) => /_todos\.svg$/.test(f)), h = () => read(path.join(pd, 'preview.html')), md = () => read(path.join(pd, 'deck.md'))
  let g = run(p, 'build.cjs'); ok('설정이 없으면 「할 일」 장을 만들지 않는다', g.code === 0 && !page(), g.out)
  edit(pc, (c) => { c.docs.todoPage = true }); g = run(p, 'build.cjs')
  ok('todo 를 「할 일」 장에 모은다', g.code === 0 && /문자로도 받는다/.test(read(path.join(pd, 'svg', page()))) && /검색을 더한다/.test(read(path.join(pd, 'svg', page()))) && /### 할 일/.test(md()) && !/\*\*TODO\*\*/.test(md()), g.out)
  edit(pc, (c) => { c.docs.manualPreview = true; c.figma = { ...c.figma, manualView: true } }); g = run(p, 'build.cjs')
  const no = page().slice(0, 2)
  ok('매뉴얼 보기에서는 검토용 장이 되고 「더보기」에서 빠진다', g.code === 0 && h().includes(`<section id="p${no}" data-review hidden>`) && !/☐/.test(h()) && h().indexOf(`<section id="p${no}"`) < h().indexOf('<section id="p00"'), g.out)
  ok('Figma 플러그인에도 설정을 넣는다', /"todoPage":true/.test(read(path.join(pd, 'figma-plugin/code.js'))))
  edit(path.join(pd, 'deck.json'), (d) => { delete d.policies[0].todo; delete d.specs[0].todo }); g = run(p, 'build.cjs'); ok('할 일이 없으면 장을 만들지 않는다', g.code === 0 && !page(), g.out)
  edit(pc, (c) => { c.docs.todoPage = 'yes' }); ok('todoPage 가 참 · 거짓이 아니면 거부한다', run(p, 'build.cjs').code === 2)
}

// 3-3-2. 여러 장으로 나뉜 장은 목차에서 첫 장에도 번호를 붙입니다
{
  const p = path.join(tmp, 'toc-part'), pd = path.join(p, 'planning'); fs.mkdirSync(p, { recursive: true })
  run(p, 'init.cjs', '--product', '책방'); edit(path.join(pd, 'deck.json'), fill)
  const toc = () => read(path.join(pd, 'preview.html')).split('<nav')[1].split('</nav>')[0]
  let g = run(p, 'build.cjs'); ok('한 장이면 목차에 번호를 붙이지 않는다', g.code === 0 && />확인 질문<\/span>/.test(toc()) && !/\(1\)/.test(toc()), g.out)
  edit(path.join(pd, 'deck.json'), (d) => { d.questions = Array.from({ length: 40 }, (_, i) => ({ q: '질문 ' + i, d: '정할 것', who: '기획' })) }); g = run(p, 'build.cjs')
  ok('나뉘면 목차의 첫 장에 (1) 을 붙인다', g.code === 0 && />확인 질문 \(1\)<\/span>/.test(toc()) && />확인 질문 \(2\)<\/span>/.test(toc()) && !/>확인 질문<\/span>/.test(toc()), g.out)
}

// 3-4. 주요 프로세스의 관련 정책을 「더보기」로 옮깁니다
{
  const p = path.join(tmp, 'flow-more'), pd = path.join(p, 'planning'), pc = path.join(pd, 'planning.config.json'); fs.mkdirSync(p, { recursive: true })
  run(p, 'init.cjs', '--product', '책방'); edit(path.join(pd, 'deck.json'), fill)
  const flow = () => read(path.join(pd, 'svg', fs.readdirSync(path.join(pd, 'svg')).find((f) => f.includes('FLOW-01'))))
  let g = run(p, 'build.cjs')
  ok('설정이 없으면 관련 정책을 장 아래에 둔다', g.code === 0 && /관련 정책/.test(flow()) && !/class="more"/.test(read(path.join(pd, 'preview.html'))), g.out)
  edit(pc, (c) => { c.docs.flowPoliciesInMore = true }); g = run(p, 'build.cjs')
  const h = read(path.join(pd, 'preview.html'))
  ok('관련 정책을 「더보기」로 옮기고 아래 자리는 빈 글로 남긴다', g.code === 0 && !/관련 정책/.test(flow()) && /y="[^"]*"><\/tspan>/.test(flow()) && /data-policy="P-01">P-01 취소<\/h4><ul><li>방문 하루 전/.test(h), g.out)
  ok('Figma 플러그인에도 설정을 넣는다', /"flowPoliciesInMore":true/.test(read(path.join(pd, 'figma-plugin/code.js'))) && /관련 정책: P-01/.test(read(path.join(pd, 'deck.md'))))
  edit(pc, (c) => { c.docs.manualPreview = true }); g = run(p, 'build.cjs')
  ok('매뉴얼 보기에서도 「더보기」에 넣는다', g.code === 0 && /data-policy="P-01"/.test(read(path.join(pd, 'preview.html'))), g.out)
  edit(pc, (c) => { c.docs.flowPoliciesInMore = 'yes' }); ok('참 · 거짓이 아니면 거부한다', run(p, 'build.cjs').code === 2)
}

// 3-5. 도형 이름으로 잇는 화살표
{
  const { flowEdge } = require('../scripts/lib/layout.cjs')
  const N = (id, x, y, w = 200, h = 60) => ({ id, k: 'step', x, y, w, h, t: id })
  const f = { nodes: [N('a', 0, 100), N('b', 300, 100), N('c', 0, 300), N('d', 600, 300)] }
  const same = (n, e, p) => { const r = flowEdge(f, e); ok(n, !r.bad.length && JSON.stringify(r.p) === JSON.stringify(p), JSON.stringify(r)) }
  same('오른쪽 도형은 곧게 잇는다', { from: 'a', to: 'b' }, [[200, 130], [300, 130]])
  same('왼쪽 도형은 거꾸로 잇는다', { from: 'b', to: 'a' }, [[300, 130], [200, 130]])
  same('아래 도형은 세로로 잇는다', { from: 'a', to: 'c' }, [[100, 160], [100, 300]])
  same('대각선은 두 번 꺾는다', { from: 'b', to: 'd' }, [[500, 130], [550, 130], [550, 330], [600, 330]])
  same('나가고 들어가는 쪽을 고르면 한 번 꺾는다', { from: 'b', to: 'd', in: 'top' }, [[500, 130], [700, 130], [700, 300]])
  same('같은 쪽끼리는 바깥으로 돈다', { from: 'c', to: 'd', out: 'bottom', in: 'bottom', gap: 50 }, [[100, 360], [100, 410], [700, 410], [700, 360]])
  const at = flowEdge(f, { from: 'a', to: 'c', t: 'N' }).at
  ok('글자 자리를 계산한다', String(at) === '120,220', String(at))
  const why = (e) => flowEdge(f, e).bad.join()
  ok('다른 도형 위를 지나면 알린다', /「b」 위를 지나갑니다/.test(why({ from: 'a', to: 'd', in: 'top' })), why({ from: 'a', to: 'd', in: 'top' }))
  ok('잘못 적은 화살표를 알린다', /도형이 없습니다/.test(why({ from: 'a', to: 'z' })) && /하나만/.test(why({ from: 'a', to: 'b', p: [[0, 0], [1, 1]] })) && /out 은/.test(why({ from: 'a', to: 'b', out: '오른쪽' })) && /같습니다/.test(why({ from: 'a', to: 'a' })) && /from · to 나 p/.test(why({})))

  const p = path.join(tmp, 'arrow'), pd = path.join(p, 'planning'), pj = path.join(pd, 'deck.json'); fs.mkdirSync(p, { recursive: true })
  const out = () => [fs.readdirSync(path.join(pd, 'svg')).filter((x) => x.endsWith('.svg')).map((x) => read(path.join(pd, 'svg', x))).join(), read(path.join(pd, 'deck.md'))].join()
  run(p, 'init.cjs', '--product', '책방'); edit(pj, fill); run(p, 'build.cjs'); const before = out()
  edit(pj, (d) => { d.flows[0].edges = [{ from: 'a', to: 'b' }, { from: 'b', to: 'c', t: 'Y', at: [620, 76] }] })
  let g = run(p, 'build.cjs'); ok('좌표로 적은 것과 그림 · 마크다운이 같다', g.code === 0 && out() === before, g.out)
  edit(pj, (d) => { d.flows[0].edges[1].to = 'z' }); g = run(p, 'build.cjs')
  ok('없는 도형을 가리키면 「고칠 것」으로 알린다', g.code === 1 && /FLOW-01: 2번째 화살표: to 「z」 도형이 없습니다/.test(g.out), g.out)
}

// 3-6. 변경 표시. 미리보기는 켜진 채로, Figma 는 고를 때만 넣습니다
async function changeMarks() {
  const p = path.join(tmp, 'changes'), pd = path.join(p, 'planning'), pc = path.join(pd, 'planning.config.json'), pj = path.join(pd, 'deck.json'); fs.mkdirSync(p, { recursive: true })
  const html = () => read(path.join(pd, 'preview.html')), svgs = () => fs.readdirSync(path.join(pd, 'svg')).map((x) => read(path.join(pd, 'svg', x))).join()
  run(p, 'init.cjs', '--product', '책방'); edit(pj, (d) => { fill(d); d.meta.version = '0.1'; d.policies.push({ g: '예약', id: 'P-02', m: '변경', d: '방문 전까지 바꿀 수 있다.', s: '초안' }) })
  run(p, 'build.cjs'); const plain = html()
  ok('설정이 없으면 변경 표시와 고르는 칸이 없다', !/변경 표시|class="changed"/.test(plain) && !/id="changes"/.test(read(path.join(pd, 'figma-plugin/ui.html'))) && !/DeckChanges = api/.test(read(path.join(pd, 'figma-plugin/code.js'))))
  // 0.2 에서 P-01 과 P-02, 화면 목록을, 0.3 에서 P-01 만 다시 고칩니다
  const keep = (v) => write(path.join(pd, `backup/${v}.json`), read(pj))
  keep('0.1'); edit(pj, (d) => { d.meta.version = '0.2'; d.policies[0].d = '이틀 전까지 취소할 수 있다.'; d.policies[1].d = '하루 전까지 바꿀 수 있다.'; d.screens[0][3] = '바뀐 설명' })
  keep('0.2'); edit(pj, (d) => { d.meta.version = '0.3'; d.policies[0].d = '사흘 전까지 취소할 수 있다.' })
  const vers = [{ version: '0.2', base: 'backup/0.1.json' }, { version: '0.3', base: 'backup/0.2.json' }]
  edit(pc, (c) => { c.changes = { versions: vers } })
  let g = run(p, 'build.cjs')
  const policy = html().split('<section id="').find((s) => /^p\d+"><h2>\d+ 정책 리스트/.test(s)), tags = (t) => [...t.matchAll(/<tspan[^>]*>(v0\.\d)<\/tspan>/g)].map((m) => m[1]).sort().join()
  ok('다시 바뀐 자리는 최근 버전으로, 나머지는 이전 버전으로 표시한다', g.code === 0 && tags(policy) === 'v0.2,v0.3', g.out + tags(policy))
  const toc = (name) => [...html().match(new RegExp(`<a href="#p\\d+"><span>\\d+</span><span>${name}</span>.*</a>`))[0].matchAll(/class="ver"[^>]*>(v[\d.]+)</g)].map((m) => m[1]).join()
  ok('목차에는 장마다 마지막으로 바뀐 버전 하나만 표시한다', toc('정책 리스트') === 'v0.3' && toc('화면 목록') === 'v0.2' && toc('메뉴 구조') === '', [toc('정책 리스트'), toc('화면 목록'), toc('메뉴 구조')].join('/'))
  ok('미리보기의 변경 표시는 처음에 켜져 있다', /<label class="changes"><input type="checkbox" checked>변경 표시/.test(html()) && !/<body class="changes-off/.test(html()))
  ok('svg 폴더의 그림에는 표시하지 않는다', !/class="changed"|v0\.2/.test(svgs()))
  ok('Figma 의 변경 표시는 처음에 꺼져 있다', /<input id="changes" type="checkbox">/.test(read(path.join(pd, 'figma-plugin/ui.html'))))

  { // 화면 그림의 표시를 묶고, 번호와 새 흐름에는 요소마다 붙이지 않습니다
    const { build } = require('../scripts/lib/layout.cjs'), { mark } = require('../scripts/lib/changes.cjs')
    const old = JSON.parse(read(pj)), now = JSON.parse(read(pj)), v = [{ tag: 'v9', color: '#15803D', ink: '#FFFFFF', deck: old }], els = now.specs[0].frames[0].els
    els[0].t = '바뀐 검색'; els[0].x += 4; els.push({ k: 'button', x: 420, y: 148, w: 120, h: 36, t: '새 버튼' })
    now.flows.push({ ...now.flows[0], id: 'FLOW-02', title: '새 흐름' })
    const pages = mark(build, now, v, {}, {}), boxes = (key) => pages.find((x) => x.key === key).nodes.filter((n) => n.change && n.type === 'rect' && n.stroke)
    const s = boxes('SCR-01-001/기본'), dots = pages.find((x) => x.key === 'SCR-01-001/기본').nodes.filter((n) => /\/mark\//.test(n.key || ''))
    ok('화면 그림에서 가까운 변경은 한 테두리로 묶고 멀리 있는 것과 나눈다', s.length === 1 && s[0].w > 440 && s[0].w < 520, JSON.stringify(s))
    els.push({ k: 'button', x: 1000, y: 600, w: 120, h: 36, t: '먼 버튼' })
    ok('떨어진 변경은 따로 표시한다', mark(build, now, v, {}, {}).find((x) => x.key === 'SCR-01-001/기본').marks === 2)
    const moved = JSON.parse(read(pj)); moved.specs[0].frames[0].els.forEach((e) => { if (e.n) e.n = 3 - e.n })
    ok('번호 동그라미만 바뀌면 화면 그림에 표시하지 않는다', dots.length > 0 && !mark(build, moved, v, {}, {}).find((x) => x.key === 'SCR-01-001/기본').nodes.some((n) => n.change && n.x < 1300), '')
    { // 여러 줄 글의 가운데 줄만 바뀌어도 버전표가 옆줄을 가리지 않습니다
      const long = (t) => ['첫째 줄의 아주 긴 설명 글입니다', t, '셋째 줄의 아주 긴 설명 글입니다'].map((x, i) => ({ k: 'text', x: 80, y: 420 + i * 24, w: 400, h: 20, t: x }))
      const o = JSON.parse(read(pj)), c = JSON.parse(read(pj)); o.specs[0].frames[0].els.push(...long('둘째 줄의 긴 설명')); c.specs[0].frames[0].els.push(...long('둘째 줄의 바뀐 설명'))
      const pg = mark(build, c, [{ ...v[0], deck: o }], {}, {}).find((x) => x.key === 'SCR-01-001/기본'), box = pg.nodes.find((n) => n.change && n.stroke), tag = pg.nodes.find((n) => n.change && /\/label$/.test(n.key))
      ok('버전표가 가까운 글을 가리면 테두리 오른쪽에 놓는다', !!box && tag.x >= box.x + box.w, JSON.stringify([box, tag]))
    }
    const okd = JSON.parse(JSON.stringify(now)), two = [{ ...v[0], version: '9' }, { ...v[0], version: '10', tag: 'v10', deck: now }]; okd.flows[1].confirmed = '9'
    const done = () => mark(build, okd, two, {}, {}).find((x) => x.key === 'flow/FLOW-02')
    ok('확인을 마친 장은 그 버전까지 표시하지 않는다', done().marks === 0 && done().vers.length === 0)
    okd.flows[1].title = '다시 바뀐 흐름'
    ok('확인한 뒤에 바뀐 곳은 새 버전으로 표시한다', done().marks > 0 && done().vers.map((x) => x.tag).join() === 'v10')
    const menu = JSON.parse(read(pj)); menu.menu.groups[0].t = '바뀐 묶음'
    const mp = mark(build, menu, v, {}, {}).find((x) => x.key === 'menu')
    ok('메뉴 구조는 바뀐 상자에만 표시한다', mp.marks === 1 && mp.vers.length === 1)
    menu.menu.confirmed = '9'
    ok('확인을 마친 메뉴 구조는 그 버전까지 표시하지 않는다', mark(build, menu, [{ ...v[0], version: '9' }], {}, {}).find((x) => x.key === 'menu').marks === 0)
    ok('새로 넣은 흐름은 장 전체를 한 번만 감싼다', boxes('flow/FLOW-02').length === 1 && boxes('flow/FLOW-01').length === 0, JSON.stringify(boxes('flow/FLOW-02')))
  }

  // Figma 를 흉내 내어 플러그인을 실제로 실행합니다
  const Node = (type) => ({ type, children: [], data: {}, getPluginData(k) { return this.data[k] || '' }, setPluginData(k, v) { this.data[k] = v }, resize(w, h) { this.width = w; this.height = h },
    appendChild(n) { n.remove(); n.parent = this; this.children.push(n) }, remove() { if (this.parent) this.parent.children = this.parent.children.filter((x) => x !== this); this.parent = null } })
  const said = [], root = Node('DOCUMENT'), figma = { root, ui: { postMessage: (m) => said.push(m) }, showUI() {}, createPage() { const n = Node('PAGE'); root.appendChild(n); return n },
    async setCurrentPageAsync(n) { figma.now = n }, async loadFontAsync() {}, async listAvailableFontsAsync() { return ['Regular', 'Bold'].map((style) => ({ fontName: { family: 'Noto Sans KR', style } })) } }
  for (const [fn, type] of [['createFrame', 'FRAME'], ['createRectangle', 'RECTANGLE'], ['createEllipse', 'ELLIPSE'], ['createText', 'TEXT'], ['createVector', 'VECTOR']]) figma[fn] = () => { const n = Node(type); if (figma.now) figma.now.appendChild(n); return n }
  const box = { figma, __html__: '' }; box.globalThis = box
  require('vm').runInNewContext(read(path.join(pd, 'figma-plugin/code.js')), box)
  const send = async (changes, contents = read(pj)) => { await figma.ui.onmessage({ type: 'import-deck', contents, changes }); return said[said.length - 1] }
  const marks = () => root.children[0].children.flatMap((f) => f.children).filter((n) => /^change\//.test(n.name)).length
  let m = await send(false); ok('고르지 않으면 Figma 에 표시를 넣지 않는다', m.level === 'success' && marks() === 0, JSON.stringify(m))
  m = await send(true); ok('고르면 미리보기와 같은 수의 표시를 넣는다', m.level === 'success' && marks() > 0 && marks() === (html().match(/<g class="changed">/g) || []).length, JSON.stringify(m) + marks())
  m = await send(false); ok('빼고 다시 가져오면 표시가 없어진다', m.level === 'success' && marks() === 0, JSON.stringify(m))
  m = await send(true, read(path.join(pd, 'backup/0.2.json'))); ok('버전이 다른 deck.json 에는 표시하지 않고 알린다', m.level === 'error' && /버전/.test(m.message), JSON.stringify(m))

  // 고객용 Figma. 미리보기에서 처음에 보이는 본문과 글이 같아야 합니다
  const later = '개발 전(지금은 전화로만 받는다).', secret = '검수자만 보는 확인 사항'
  edit(pj, (d) => { d.policies[0].d += ' ' + later; d.specs[0].checks = [secret]; d.questions = d.questions || [] })
  const load = () => { const b = { figma, __html__: '' }; b.globalThis = b; require('vm').runInNewContext(read(path.join(pd, 'figma-plugin/code.js')), b) }
  const frames = () => root.children[0].children, words = (list) => list.flatMap((f) => f.children).filter((n) => n.type === 'TEXT').flatMap((n) => n.characters.split('\n')).map((t) => t.trim()).filter(Boolean).sort().join('\n')
  const plain2 = (t) => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&')
  const body = (marked) => html().split('<section id="').slice(1).filter((x) => !/^p\d+" data-review/.test(x)).map((x) => { const v = x.slice(x.indexOf('<svg'), x.indexOf('</svg>')); return marked ? v : v.replace(/<g class="changed">[^]*?<\/g>/g, '') })
    .flatMap((x) => [...x.matchAll(/<tspan[^>]*>([^<]*)<\/tspan>/g)].map((k) => plain2(k[1]).trim())).filter(Boolean).sort().join('\n')
  edit(pc, (c) => { c.docs.manualPreview = true }); run(p, 'build.cjs'); load(); m = await send(false)
  ok('설정이 없으면 Figma 에 모든 내용을 넣는다', words(frames()).includes(secret) && words(frames()).includes('개발 전(지금은'), JSON.stringify(m))
  const old = frames().map((f) => f.data['planning-deck-frame-key']).filter((k) => /^(questions|glossary\/(rules|doc))/.test(k))
  edit(pc, (c) => { c.figma = { ...c.figma, manualView: true } }); g = run(p, 'build.cjs'); load(); m = await send(false)
  ok('전에 가져온 검토용 장은 지우지 않고 알린다', g.code === 0 && old.length > 0 && m.level === 'warning' && m.message.includes(`검토용 장 ${old.length}개`), g.out + JSON.stringify(m))
  for (const f of [...frames()]) f.remove()
  for (const marked of [false, true]) {
    m = await send(marked); const got = words(frames())
    ok(`고객용 Figma 의 글이 미리보기의 본문과 같다(변경 표시 ${marked ? '켬' : '끔'})`, m.level === 'success' && got.length > 0 && got === body(marked) && !got.includes(secret) && !got.includes('개발 전'), JSON.stringify(m))
  }
  { // 검토용 장은 고를 때만, 본문 위에 따로 놓습니다
    const isR = (f) => /^(questions|glossary\/(rules|doc))/.test(f.data['planning-deck-frame-key']), n = frames().length, at = () => frames().filter((f) => !isR(f)).map((f) => [f.x, f.y].join()).join('|'), was = at()
    await figma.ui.onmessage({ type: 'import-deck', contents: read(pj), changes: false, review: true }); m = said[said.length - 1]
    const r = frames().filter(isR), spots = frames().map((f) => [f.x, f.y].join())
    ok('검토용 장을 고르면 본문 위에 따로 놓고 이름에 표시한다', m.level === 'success' && r.length > 0 && frames().length === n + r.length && r.every((f) => f.y + 1080 < 0 && f.name.startsWith('검토용 · ')) && at() === was && new Set(spots).size === spots.length, JSON.stringify(m) + spots.join(' '))
    m = await send(false); ok('다시 빼고 가져오면 남은 검토용 장을 알린다', m.level === 'warning' && m.message.includes(`검토용 장 ${r.length}개`), JSON.stringify(m))
    ok('플러그인 창의 검토용 장은 처음에 꺼져 있다', /<input id="review" type="checkbox">/.test(read(path.join(pd, 'figma-plugin/ui.html'))))
    const secs = [...html().matchAll(/<section id="p(\d+)"( data-review hidden)?>/g)], first = secs.findIndex((x) => !x[2])
    ok('미리보기의 검토용 장은 표지 앞에 모은다', secs[first][1] === '00' && secs.slice(0, first).length === r.length && secs.slice(first).every((x) => !x[2]) && html().indexOf('>검토용 장</div>') < html().indexOf('>기획서</div>'))
    for (const f of r) f.remove()
  }
  m = await send(false, JSON.stringify((() => { const d = JSON.parse(read(pj)); d.policies[0].d = '개발 전입니다'; return d })()))
  ok('감추지 못한 「개발 전」 표시가 있으면 가져오지 않는다', m.level === 'error' && /개발 전/.test(m.message), JSON.stringify(m))
  edit(pc, (c) => { c.docs.manualPreview = false }); ok('매뉴얼 보기 없이 고객용 Figma 만 켜면 거부한다', run(p, 'build.cjs').code === 2)
  edit(pc, (c) => { delete c.figma.manualView })

  edit(pc, (c) => { c.docs.manualPreview = true }); g = run(p, 'build.cjs')
  ok('매뉴얼 보기에서도 표시한다', g.code === 0 && /class="changed"/.test(html()) && /class="review"/.test(html()) && /class="changes"/.test(html()), g.out)
  for (const manualPreview of [false, true]) {
    edit(pc, (c) => { Object.assign(c.docs, { manualPreview, flowPoliciesInMore: true }) }); g = run(p, 'build.cjs')
    const buttons = html().match(/<button type="button" class="more"[^>]*>.*?<\/button>/g) || []
    ok(`「더보기」의 버전은 버튼이 아니라 창 안에만 표시한다(매뉴얼 보기 ${manualPreview ? '켬' : '끔'})`, g.code === 0 && buttons.length > 0 && buttons.every((b) => b.endsWith('>더보기</button>')) && /<h4 data-policy="P-01">[^<]*<span class="ver"[^>]*>v0\.3</.test(html()), g.out + buttons.join())
  }
  { // 목차의 버전은 본문이나 「더보기」에 표시가 있을 때만 나옵니다
    const was = read(pj), v3 = path.join(pd, 'backup/0.2.json'), wasOld = read(v3), name = '예약 목록', secs = () => html().split('<section id="').slice(1)
    const ids = (t) => [...t.matchAll(/class="ver"[^>]*>(v[\d.]+)</g)].map((x) => x[1]), last = (s) => { const no = s.match(/^p(\d+)/)[1]; return ids(html().match(new RegExp(`<a href="#p${no}".*</a>`))[0]).join() }
    const seen = (s) => [...ids(s), ...tags(s.slice(s.indexOf('<svg'))).split(',').filter(Boolean)].sort().pop() || ''
    const more = '더보기에만 더한 확인 사항'; edit(pj, (d) => { d.specs[0].checks = [...d.specs[0].checks, more]; d.specs[0].todo = ['더한 할 일'] }); g = run(p, 'build.cjs')
    const s = secs().find((x) => x.includes(more))
    ok('「더보기」만 바뀌어도 바뀐 글과 목차에 버전을 표시한다', new RegExp(`${more}<span class="ver"[^>]*>v0\\.3<`).test(s) && /더한 할 일<span class="ver"/.test(s) && last(s) === 'v0.3', g.out + last(s))
    ok('목차의 버전은 본문이나 「더보기」에 있는 마지막 버전과 같다', secs().every((x) => last(x) === seen(x)), secs().map((x) => `${last(x)}/${seen(x)}`).join())
    write(pj, was); write(v3, wasOld)
  }
  edit(pj, (d) => { d.meta.version = '0.4' }); g = run(p, 'build.cjs'); ok('버전을 올리고 설정을 빠뜨리면 알린다', g.code === 1 && /마지막 버전\(0\.3\)/.test(g.out), g.out)
  edit(pc, (c) => { c.changes.versions.push({ version: '0.4', base: 'backup/없음.json' }) }); g = run(p, 'build.cjs'); ok('이전 정본이 없으면 알린다', g.code === 1 && /이전 정본 .* 없습니다/.test(g.out), g.out)
  edit(pc, (c) => { c.changes.versions = [{ version: '0.4', base: 'a.json', color: '초록' }] }); ok('색을 잘못 적으면 거부한다', run(p, 'build.cjs').code === 2)
}

changeMarks().catch((e) => ok('변경 표시 시험', false, e.stack)).then(() => {
// 4. 이미지. 브라우저가 없으면 건너뜁니다
r = run(a, 'build.cjs'); const png = path.join(tmp, 'out.png'); r = run(a, 'render.cjs', png, 'SCR-01-001', '메뉴 구조', '주요 프로세스', '권한 정의')
if (/찾지 못했습니다/.test(r.out) && /BROWSER_PATH/.test(r.out)) console.log('건너뜀  이미지 만들기: 브라우저가 없음')
else ok('장을 이미지로 만든다', r.code === 0 && fs.statSync(png).size > 10000, r.out)

if (!keep) fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
console.log(`\n${process.platform} · Node ${process.version} · 통과 ${pass}, 실패 ${fail}`)
process.exitCode = fail ? 1 : 0
})
