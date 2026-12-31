// 매뉴얼 보기 미리보기(docs.manualPreview). 쓰는 사람에게 필요한 내용만 그리고, 감춘 내용은 장마다 「더보기」로 보여 줍니다.
// preview.html 만 바뀝니다. svg/ 와 deck.md 에는 모든 내용이 그대로 있습니다. Figma 는 figma.manualView 로 따로 고릅니다.
const { build, toSvg } = require('./layout.cjs')
const { mark, policyVersion, textVersion } = require('./changes.cjs')
const { toPreview, badge } = require('./preview.cjs')
const { strip, leftover, isReview } = require('./reader.cjs')

/** 「더보기」 버튼과 창. 장 제목 앞에 넣습니다 */
const moreBox = (no, name, body, esc) => `<button type="button" class="more" data-for="m${no}" aria-haspopup="dialog">더보기</button>
<dialog id="m${no}" aria-labelledby="t${no}"><header><strong id="t${no}">${esc(name)}</strong><form method="dialog"><button>닫기</button></form></header><div class="body">${body}</div></dialog>`

/** 주요 프로세스 장의 관련 정책. 번호, 이름, 내용을 함께 적습니다 */
const flowPolicies = (flow, policies, esc, verOf = () => null) => '<h3>관련 정책</h3>' + (flow.policies.map((id) => policies.find((p) => p.id === id)).filter(Boolean)
  .map((p) => `<h4 data-policy="${esc(p.id)}">${esc(`${p.id} ${p.m}`)}${verOf(p.id) ? badge(verOf(p.id)) : ''}</h4><ul>${[].concat(p.d).filter(Boolean).map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`).join('') || '<p>없음</p>')

/** 흐름의 「더보기」 창에서 정책마다 붙일 버전 */
const flowVersions = (deck, vers, flow) => (id) => policyVersion(deck, vers, flow, id)

/** 본문에 표시한 버전에 「더보기」에 표시한 버전을 더합니다. 목차는 둘 중 하나라도 있을 때만 버전을 표시합니다 */
const withMore = (vers, inBody, inMore) => vers.filter((v) => [...inBody, ...inMore].some((x) => x && x.tag === v.tag))

/** 흐름 장의 「더보기」에 표시할 버전 */
const flowMoreVers = (deck, vers, key) => { const flow = deck.flows.find((f) => 'flow/' + f.id === key); return flow ? flow.policies.map(flowVersions(deck, vers, flow)).filter(Boolean) : [] }

/** 매뉴얼 보기를 쓰지 않는 미리보기에 주요 프로세스 장의 「더보기」만 넣습니다(docs.flowPoliciesInMore) */
function withFlowMore(html, deck, pages, esc, vers = []) {
  for (const s of pages) {
    const flow = deck.flows.find((f) => 'flow/' + f.id === s.key)
    if (!flow) continue
    html = html.replace(`<section id="p${s.no}">`, (x) => x + moreBox(s.no, s.name, flowPolicies(flow, deck.policies, esc, flowVersions(deck, vers, flow)), esc))
  }
  return html.replace('</head>', () => `<style>${MORE_CSS}</style></head>`).replace('</body>', () => `<script>(${openMore})()</script></body>`)
}

function toManual(source, shell, esc, layout = {}, vers = []) {
  const { deck, dev: found } = strip(source), bad = []
  // todo 를 「할 일」 장에 모으면(docs.todoPage) 「더보기」에는 「개발 전」 문장만 남깁니다
  const dev = layout.todoPage ? found.filter((d) => !d.todo) : found
  const was = vers.map((v) => ({ source: v.deck, ...strip(v.deck) })), olds = vers.map((v, i) => ({ ...v, deck: was[i].deck })), pages = mark(build, deck, olds, shell, { ...layout, manual: true })
  for (const p of pages) for (const o of p.overflow) bad.push(`매뉴얼 보기 ${p.name}: 넘침 「${o}」`)
  if (leftover(deck)) bad.push('매뉴얼 보기: 감추지 못한 「개발 전」 표시가 남았습니다. 「개발 전(지금은 …).」 모양으로 적으세요')

  const svgs = pages.map((p, i) => ({ no: String(i).padStart(2, '0'), key: p.key, name: p.name, svg: toSvg(p), vers: p.vers }))
  // 표의 줄은 줄에 붙은 이름표로, 나머지는 장 이름표로 찾습니다
  const pageOf = (anchor) => {
    const row = pages.findIndex((p) => p.nodes.some((n) => n.key === anchor))
    return row >= 0 ? row : pages.findIndex((p) => p.key === anchor)
  }
  const later = pages.map(() => [])
  for (const d of dev) {
    const i = pageOf(d.anchor)
    if (i < 0) bad.push(`매뉴얼 보기: 「${d.at}」의 개발 예정을 둘 장이 없습니다`)
    else later[i].push(d)
  }

  // ver 는 글마다 붙일 버전표를 돌려줍니다
  const list = (a, ver) => a.length ? `<ul>${a.map((x) => `<li>${esc(x)}${ver(x)}</li>`).join('')}</ul>` : '<p>없음</p>'
  const todoText = (d) => (d.at ? `${d.at}: ${d.t}` : d.t)
  const todos = (a, ver) => a.length ? `<ul class="todo">${a.map((d) => `<li>☐ ${esc(todoText(d))}${ver(todoText(d))}</li>`).join('')}</ul>` : '<p>없음</p>'
  const part = (t, body) => `<h3>${t}</h3>${body}`
  const specs = Object.fromEntries(source.specs.map((s) => [`${s.id}/${s.page}`, s]))
  /** 화면 장의 「더보기」에 넣을 글 */
  const specTexts = (sp, policies) => {
    const policy = Object.fromEntries(policies.map((p) => [p.id, p])), refs = sp.notes.filter((n) => n.p)
    return {
      info: [`주소: ${sp.path}`],
      moves: sp.notes.filter((n) => n.to).map((n) => `${n.no}번 ${n.t}: ${n.to.join(', ')}`),
      checks: sp.checks,
      refs: refs.map((n) => ({ t: `${n.no}번 ${n.t}`, items: n.p.filter((id) => policy[id]).map((id) => `${id} ${policy[id].m}: ${[].concat(policy[id].d).join(' ')}`) })),
      apis: sp.apis.join(', '), doc: sp.source || '',
    }
  }
  // 앞줄이 늘거나 줄어 밀린 번호는 바뀐 것으로 보지 않습니다
  const plain = (t) => t.replace(/^\d+번 /, '')
  /** 버전마다 고치기 직전의 「더보기」에 있던 글. 그때 없던 화면이면 null */
  const before = (key) => was.map((w) => {
    const sp = specs[key] && w.source.specs.find((s) => `${s.id}/${s.page}` === key)
    if (specs[key] && !sp) return null
    const x = sp && specTexts(sp, w.deck.policies)
    return new Set([...w.dev.map(todoText), ...(x ? [...x.info, ...x.moves, ...x.checks, ...x.refs.flatMap((r) => r.items), x.apis, x.doc] : [])].map(plain))
  })
  const bodies = svgs.map((s, i) => {
    const sp = specs[s.key], old = before(s.key), used = []
    const ver = (t) => { const v = t ? textVersion(source, vers, s.key, old, plain(t)) : undefined; if (v) used.push(v); return v ? badge(v) : '' }
    let body = ''
    if (sp) {
      const refs = sp.notes.filter((n) => n.p)
      const ids = new Set(refs.flatMap((n) => n.p))
      const soon = [...later[i], ...dev.filter((d) => ids.has(d.anchor.replace(/^policies\//, '')))]
      const x = specTexts(sp, deck.policies), author = `작성자: ${source.meta.author}`
      body = part('화면 정보', list([author, ...x.info], (t) => (t === author ? '' : ver(t))))
        + part('이동', list(x.moves, ver))
        + part('확인 사항', list(x.checks, ver))
        + (layout.todoPage && !soon.length ? '' : part('TODO', todos(soon, ver)))
        + part('관련 정책', x.refs.map((r) => `<h4>${esc(r.t)}</h4>${list(r.items, ver)}`).join('') || '<p>없음</p>')
        + part('연관 API', `<p>${esc(x.apis || '없음')}${ver(x.apis)}</p>`)
        + part('화면 문서', `<p>${esc(x.doc || '없음')}${ver(x.doc)}</p>`)
    } else {
      const flow = layout.flowPoliciesInMore && deck.flows.find((f) => 'flow/' + f.id === s.key)
      const soon = [...later[i], ...(flow ? dev.filter((d) => flow.policies.includes(d.anchor.replace(/^policies\//, ''))) : [])]
      if (flow) { body = flowPolicies(flow, deck.policies, esc, flowVersions(source, vers, flow)); used.push(...flowMoreVers(source, vers, s.key)) }
      if (soon.length) body += part('TODO', todos(soon, ver))
    }
    return { body, used }
  })
  // 검토용 장은 인터뷰에 쓰는 자료라 본문과 나누어 표지 앞에 둡니다. 장 번호는 svg/ 의 파일 이름과 같게 그대로 둡니다
  const shown = svgs.map((s, i) => ({ ...s, vers: withMore(vers, s.vers, bodies[i].used) })), review = shown.filter((s) => isReview(s.key)), main = shown.filter((s) => !isReview(s.key))
  let html = toPreview(source.meta.title, [...review, ...main], esc, vers.length > 0)
  if (review.length && main.length) for (const [name, s] of [['검토용 장', review[0]], ['기획서', main[0]]]) html = html.replace(`<a href="#p${s.no}">`, (x) => `<div class="group" data-review hidden>${name}</div>` + x)
  svgs.forEach((s, i) => {
    const { body } = bodies[i]
    const open = `<section id="p${s.no}">`
    const extra = body && moreBox(s.no, s.name, body, esc)
    html = html.replace(open, () => (isReview(s.key) ? `<section id="p${s.no}" data-review hidden>` : open) + (extra || ''))
    if (isReview(s.key)) html = html.replace(`<a href="#p${s.no}">`, () => `<a href="#p${s.no}" data-review hidden>`).replace(`<h2>${s.no} `, (x) => `<h2><span class="tag">검토용</span>${x.slice(4)}`)
  })
  html = html.replace('<nav id="toc-list"', (x) => '<label class="review"><input type="checkbox">검토용 장 보기</label>\n' + x)
  return { html: html.replace('</head>', () => `<style>${CSS}</style></head>`).replace('</body>', () => `<script>(${openMore})();(${client})()</script></body>`), bad }
}

const MORE_CSS = `
section{position:relative}h2{padding-right:96px;min-height:32px}
button.more{position:absolute;top:-8px;right:24px;height:32px;padding:0 14px;border:1px solid #1a56db;border-radius:6px;background:#fff;color:#1a56db;font:700 13px inherit;cursor:pointer}
dialog{width:min(640px,calc(100vw - 32px));max-height:80vh;padding:0;border:1px solid #b8b8b8;border-radius:10px;font-size:14px;line-height:1.6}
dialog::backdrop{background:#0006}dialog header{position:sticky;top:0;display:flex;justify-content:space-between;align-items:center;padding:10px 16px;border-bottom:1px solid #dcdcdc;background:#fff}
dialog header button{height:30px;padding:0 12px;cursor:pointer}dialog .body{padding:4px 20px 16px}dialog h3{font-size:14px;margin:16px 0 4px}dialog h4{font-size:13px;margin:8px 0 0;color:#444}dialog ul{margin:4px 0;padding-left:18px}dialog ul.todo{list-style:none;padding-left:1.4em;text-indent:-1.4em}
@media print{button.more{display:none}}`

const CSS = MORE_CSS + `
section.last{min-height:calc(100vh - 16px);margin-bottom:0}
#toc [hidden]{display:none}#toc .group{padding:10px 8px 4px;color:#666;font-size:12px;font-weight:700}#toc a+.group{margin-top:8px;border-top:1px solid #dcdcdc}
h2 .tag{margin-right:8px;padding:2px 8px;border-radius:4px;background:#444;color:#fff;font-size:12px}
#toc label.review{display:flex;gap:6px;align-items:center;padding:8px 16px;border-bottom:1px solid #dcdcdc;cursor:pointer}
.toc-off #toc label.review{display:none}`

/** 브라우저에서 실행됩니다. 바깥의 변수를 쓰지 않습니다 */
function openMore() {
  for (const b of document.querySelectorAll('button.more')) b.addEventListener('click', () => document.getElementById(b.dataset.for).showModal())
}

/** 브라우저에서 실행됩니다. 바깥의 변수를 쓰지 않습니다 */
function client() {
  const sections = [...document.querySelectorAll('section')], box = document.querySelector('#toc .review input')
  const mark = () => {
    const shown = sections.filter((s) => !s.hidden)
    sections.forEach((s) => s.classList.toggle('last', s === shown[shown.length - 1]))
  }
  const apply = () => {
    for (const el of document.querySelectorAll('[data-review]')) el.hidden = !box.checked
    mark()
    dispatchEvent(new Event('resize'))
  }
  // 켜면 맨 위의 검토용 장으로 가고, 끄면 보던 장을 그대로 봅니다
  box.addEventListener('change', () => {
    const link = document.querySelector('#toc a[aria-current]'), seen = link && document.getElementById(link.hash.slice(1)), top = seen ? seen.getBoundingClientRect().top : 0
    apply()
    if (box.checked || !seen || seen.hidden) scrollTo(0, 0)
    else scrollBy(0, seen.getBoundingClientRect().top - top)
  })
  // 새로 고침 때 브라우저가 체크 상태를 되살려도 맞춥니다
  addEventListener('pageshow', apply)
  apply()
}

module.exports = { toManual, withFlowMore, withMore, flowMoreVers }
