/*
 * 읽는 사람에게 보일 내용만 남기는 규칙. 매뉴얼 보기(docs.manualPreview)와 고객용 Figma(figma.manualView)가 이 파일을 같이 씁니다.
 * Figma 플러그인에도 들어가므로 화면(DOM), 파일, Figma 기능을 쓰지 않습니다.
 */
(function (root) {
  const LATER = /\s*개발 전\(지금은 [^]*?\)(?:\.|(?=\s*$))/g
  const MARKED = /\s*\(개발 전\)/g
  /** 검토하는 사람만 보는 장. 미리보기에서는 「검토용 장 보기」를 켜야 나오고, 고객용 Figma 에는 넣지 않습니다 */
  const REVIEW = /^(questions|todos|glossary\/rules|glossary\/doc)(\/|$)/
  const isReview = (key) => REVIEW.test(key)

  /** 「개발 전」 문장과 todo 를 떼어 내고, 어느 장의 어느 곳이었는지 모읍니다. */
  function strip(source) {
    const deck = JSON.parse(JSON.stringify(source)), dev = []
    // 「할 일」 장(docs.todoPage)에 쓸 목록은 떼어 내기 전에 남겨 둡니다
    const keep = (a, name) => a.filter((x) => x.todo).map((x) => ({ id: x.id, [name]: x[name], todo: x.todo }))
    deck.todoKept = { flows: keep(source.flows, 'title'), policies: keep(source.policies, 'm'), specs: keep(source.specs, 'page') }
    const cut = (obj, key, anchor, at) => {
      if (typeof obj[key] !== 'string') return
      obj[key] = obj[key]
        .replace(LATER, (x) => { dev.push({ anchor, at, t: x.trim() }); return '' })
        .replace(MARKED, () => { dev.push({ anchor, at, t: '개발 전' }); return '' })
        .trim()
    }
    /** todo 목록을 떼어 냅니다 */
    const todo = (obj, anchor, at = '') => { for (const t of obj.todo || []) dev.push({ anchor, at, t, todo: true }); delete obj.todo }
    for (const s of deck.specs) {
      const anchor = `${s.id}/${s.page}`
      todo(s, anchor)
      cut(s, 'purpose', anchor, '목적')
      for (const n of s.notes) for (const k of ['t', 'd', 'w']) cut(n, k, anchor, `${n.no}번 ${n.t}`)
    }
    for (const p of deck.policies) {
      const at = [`policies/${p.id}`, `${p.id} ${p.m}`]
      todo(p, ...at)
      if (!Array.isArray(p.d)) { cut(p, 'd', ...at); continue }
      p.d.forEach((_, i) => cut(p.d, i, ...at))
      p.d = p.d.filter(Boolean)
    }
    for (const kind of ['required', 'check']) deck.validations[kind].forEach((r, i) => { for (const k of ['s', 'm', 'r']) cut(r, k, `row/${kind}/${i}`, `${r.at} ${r.s}`) })
    for (const f of deck.flows) todo(f, 'flow/' + f.id)
    for (const f of deck.flows) for (const n of f.nodes) cut(n, 't', 'flow/' + f.id, String(n.t).replace(/\n/g, ' ').replace(MARKED, ''))
    return { deck, dev }
  }

  /** 떼어 내지 못한 「개발 전」 표시가 남았는지 봅니다 */
  const leftover = (deck) => JSON.stringify([deck.screens, deck.menu, deck.permissions, deck.flows, deck.policies, deck.validations, deck.specs.map((s) => [s.purpose, s.notes, s.frames])]).includes('개발 전')

  const api = { strip, leftover, isReview }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else root.DeckReader = api
})(typeof globalThis !== 'undefined' ? globalThis : this)
