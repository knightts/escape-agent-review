/*
 * 변경 표시. 버전마다 고치기 직전의 deck.json 과 비교해 바뀐 자리에 테두리와 버전표를 그립니다.
 * 미리보기와 Figma 플러그인이 이 파일을 같이 쓰므로 화면(DOM), 파일, Figma 기능을 쓰지 않습니다.
 * vers: 오래된 버전부터 [{ tag, color, ink, deck }]. deck 은 그 버전으로 고치기 직전의 정본입니다.
 */
(function (root) {
  const LEFT = 1380 // 화면설계서에서 오른쪽 설명 표가 시작하는 자리(layout.cjs 의 px)
  const NEAR = 40 // 화면 그림에서 이보다 가까운 표시는 하나로 묶습니다
  const str = (n) => n.lines.join(' ').replace(/\s+/g, ' ').trim()
  const lineW = (l, s) => Array.from(l).reduce((a, c) => a + (/[ᄀ-ᇿ　-鿿가-힯]/.test(c) ? 0.93 : c === ' ' ? 0.27 : /[A-Z0-9]/.test(c) ? 0.62 : 0.54), 0) * s
  /** 글자가 실제로 놓이는 자리 */
  const inkBox = (t) => { const w = Math.min(t.w, Math.max(...t.lines.map((l) => lineW(l, t.s)))); return { x: t.a === 'c' ? t.x + (t.w - w) / 2 : t.a === 'r' ? t.x + t.w - w : t.x, y: t.y, w, h: t.h } }
  const near = (a, b) => Math.abs(a - b) < 1
  const inside = (t, r) => { const cy = t.y + t.h / 2, cx = t.x + t.w / 2; return cx > r.x && cx < r.x + r.w && cy > r.y && cy < r.y + r.h }
  const texts = (p) => p.nodes.filter((n) => n.type === 'text' && str(n))
  const isSpec = (deck, p) => deck.specs.some((s) => `${s.id}/${s.page}` === p.key)
  /** 이어진 장은 이름표 뒤에 /2 처럼 번호가 붙습니다 */
  const family = (p) => p.key.replace(/\/\d+$/, '')

  /** 표의 줄. 높이와 위치가 같은 칸을 묶고, 왼쪽에 합쳐진 칸의 글도 비교에 넣습니다 */
  function rows(p, from = 0) {
    const rs = p.nodes.filter((n) => n.type === 'rect' && n.stroke && n.x >= from), ts = texts(p), out = []
    for (const r of rs) {
      let g = out.find((o) => near(o.y, r.y) && near(o.h, r.h))
      if (!g) out.push(g = { y: r.y, h: r.h, x: r.x, r: r.x + r.w, cells: [] })
      g.x = Math.min(g.x, r.x); g.r = Math.max(g.r, r.x + r.w); g.cells.push(r)
    }
    return out.map((g) => {
      const wide = rs.filter((r) => !g.cells.includes(r) && r.y <= g.y + 1 && r.y + r.h >= g.y + g.h - 1)
      const values = wide.concat(g.cells).sort((a, b) => a.x - b.x).map((c) => ts.filter((t) => inside(t, c)).map(str).join(' '))
      // 앞줄이 늘거나 줄어 밀린 번호는 바뀐 것으로 보지 않습니다
      if (/^\d+$/.test(values[0])) values.shift()
      return { x: g.x, y: g.y, w: g.r - g.x, h: g.h, values }
    }).filter((g) => g.values.some(Boolean))
  }

  /** 이전 정본으로 만든 장(oldPages)에서 바뀐 자리 */
  function changed(deck, p, oldDeck, oldPages) {
    const spec = isSpec(deck, p), base = oldPages.filter((o) => (spec ? o.key === p.key : family(o) === family(p)))
    // 새로 넣은 화면설계서와 주요 프로세스 장은 글마다 표시하지 않고 장 전체를 한 번만 감쌉니다
    if ((spec || /^flow\//.test(p.key)) && !base.length) return [{ x: 14, y: 26, w: p.w - 28, h: p.h - 40 }]
    const has = new Set(base.flatMap((o) => texts(o).map(str)))
    const box = (t) => {
      // 글을 감싸는 가장 작은 칸이나 도형. 너무 크면(화면 틀) 글만 감쌉니다
      const shapes = p.nodes.flatMap((n) => {
        if (n.type === 'rect' && (n.stroke || n.fill)) return [n]
        if (n.type !== 'poly' || n.pts.length < 4) return []
        const xs = n.pts.map((q) => q[0]), ys = n.pts.map((q) => q[1]), x = Math.min(...xs), y = Math.min(...ys)
        return [{ x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }]
      }).filter((r) => inside(t, r) && r.h <= 150).sort((a, b) => a.w * a.h - b.w * b.h)
      if (shapes[0]) return shapes[0]
      const k = inkBox(t)
      return { x: k.x - 6, y: k.y - 3, w: k.w + 12, h: k.h + 6, loose: true }
    }
    if (spec) {
      // 왼쪽 그림은 번호를 뺀 글을 자리와 함께 비교하고, 오른쪽 설명 표는 줄로 비교합니다. 문서 날짜는 비교하지 않습니다
      const at = (t) => [Math.round(t.x), Math.round(t.y), str(t)].join('|'), was = new Set(base.flatMap((o) => texts(o).map(at)))
      const dots = p.nodes.filter((n) => n.type === 'ellipse' && String(n.key || '').startsWith(p.key + '/mark/')), dot = (t) => dots.some((d) => near(d.x, t.x) && near(t.w, d.w) && inside(t, d))
      const left = texts(p).filter((t) => t.x < LEFT && !dot(t) && str(t) !== deck.meta.date && !was.has(at(t))).map(box)
      const sig = new Set(base.flatMap((o) => rows(o, LEFT).map((r) => r.values.join('|'))))
      return left.concat(rows(p, LEFT).filter((r) => !sig.has(r.values.join('|'))))
    }
    // 메뉴 아래 묶음의 라벨은 양식이므로 표시하지 않습니다
    if (/^(menu|flow)(\/|$)/.test(p.key)) return texts(p).filter((t) => !has.has(str(t)) && !(p.key === 'menu' && str(t) === (deck.menu.extra || {}).t)).map(box)
    const perm = family(p) === 'permissions', key = (v) => (perm ? v.slice(0, -1) : v).join('|')
    const sig = new Set(base.flatMap((o) => rows(o).map((r) => key(r.values))))
    // 권한 표의 비고는 첫 역할 줄에 붙으므로, 새로 쓴 비고만 바뀐 것으로 봅니다
    return rows(p).filter((r) => { const last = r.values[r.values.length - 1]; return !sig.has(key(r.values)) || (perm && last && !has.has(last)) })
  }

  /** 맞닿거나 겹친 상자를 하나로 합칩니다. 칸이 없는 글(loose)은 줄 사이가 떨어져 있어도 합칩니다 */
  function join(list) {
    const out = list.map(({ x, y, w, h, loose }) => ({ x, y, w, h, loose }))
    const has = (o, i) => i.x >= o.x - 1 && i.y >= o.y - 1 && i.x + i.w <= o.x + o.w + 1 && i.y + i.h <= o.y + o.h + 1
    for (let again = true; again;) {
      again = false
      for (let i = 0; i < out.length && !again; i++) for (let j = i + 1; j < out.length && !again; j++) {
        const a = out[i], b = out[j]
        const stack = near(a.x, b.x) && near(a.w, b.w) && (near(a.y + a.h, b.y) || near(b.y + b.h, a.y))
        const side = near(a.y, b.y) && near(a.h, b.h) && (near(a.x + a.w, b.x) || near(b.x + b.w, a.x))
        const lines = a.loose && b.loose && near(a.x, b.x) && Math.max(a.y, b.y) - Math.min(a.y + a.h, b.y + b.h) < 16
        if (!stack && !side && !lines && !has(a, b) && !has(b, a)) continue
        const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y)
        out[i] = { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y, loose: a.loose && b.loose }
        out.splice(j, 1); again = true
      }
    }
    return out
  }

  /** 화면 그림에서 가까이 있는 표시를 한 테두리로 묶습니다. 요소마다 붙이면 버전표가 화면의 글을 가립니다 */
  function group(list) {
    const out = list.map((b) => ({ ...b, n: 1 })), far = (a, b) => Math.max(a.x - b.x - b.w, b.x - a.x - a.w, a.y - b.y - b.h, b.y - a.y - a.h)
    for (let again = true; again;) {
      again = false
      for (let i = 0; i < out.length && !again; i++) for (let j = i + 1; j < out.length && !again; j++) {
        const a = out[i], b = out[j]
        if (far(a, b) > NEAR) continue
        const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y)
        out[i] = { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y, n: a.n + b.n }
        out.splice(j, 1); again = true
      }
    }
    // 묶은 테두리는 안의 칸과 겹치지 않게 조금 띄웁니다
    return out.map(({ x, y, w, h, n }) => (n > 1 ? { x: x - 8, y: y - 8, w: w + 16, h: h + 16 } : { x, y, w, h }))
  }

  /** 테두리와 버전표. 버전표는 오른쪽 위에 놓고, 글을 가리면 상자 안쪽, 상자 오른쪽 바깥 순서로 옮깁니다. 모두 가리면 낮은 표를 씁니다 */
  function draw(p, b, v, no, inks) {
    const w = v.tag.length * 8 + 14, at = b.x + b.w + 2 - w, low = [at, b.y - 14, 14], spots = [[at, b.y - 20, 20], [at, b.y, 20], [b.x + b.w + 2, b.y - 2, 20], low]
    const [x, y, h] = spots.find(([x, y, h]) => x + w <= p.w && !inks.some((t) => t.x < x + w && t.x + t.w > x && t.y + 3 < y + h && t.y + t.h - 3 > y)) || low
    const key = `change/${v.tag}/${p.key}/${no}`, s = h < 20 ? 12 : 13
    return [
      { type: 'rect', x: b.x, y: b.y, w: b.w, h: b.h, stroke: v.color, sw: 4, key, change: true },
      { type: 'rect', x, y, w, h, fill: v.color, key: key + '/label', change: true },
      { type: 'text', x, y, w, h, lines: [v.tag], s, lh: h, b: true, color: v.ink, a: 'c', key: key + '/version', change: true },
    ]
  }

  /** 확인을 마친 장(confirmed)은 그 버전까지 표시하지 않습니다. 표시할 첫 버전의 순서를 돌려줍니다 */
  const after = (item, vers) => (item && item.confirmed ? vers.findIndex((v) => v.version === item.confirmed) + 1 : 0)
  const itemOf = (deck, p) => (p.key === 'menu' ? deck.menu : null) || deck.flows.find((f) => 'flow/' + f.id === p.key) || deck.specs.find((s) => `${s.id}/${s.page}` === p.key)

  /**
   * 변경 표시를 넣은 장의 목록을 만듭니다. 장마다 vers(표시한 버전), marks(표시한 곳의 수)가 붙습니다.
   * 여러 버전에서 바뀐 자리는 가장 최근 버전으로 표시하고, 다시 바뀌지 않은 자리는 이전 버전의 표시를 그대로 둡니다.
   */
  function mark(build, deck, vers, shell, opt) {
    const olds = vers.map((v) => build(v.deck, shell, opt)), at = (b) => [b.x, b.y, b.w, b.h].map(Math.round).join()
    return build(deck, shell, opt).map((p) => {
      if (p.key === 'cover' || family(p) === 'history') return Object.assign(p, { vers: [], marks: 0 })
      const lists = vers.map((v, i) => changed(deck, p, v.deck, olds[i])), inks = texts(p).map(inkBox), under = [], over = [], used = [], from = after(itemOf(deck, p), vers)
      let no = 0
      vers.forEach((v, i) => {
        if (i < from) return
        const later = new Set(lists.slice(i + 1).flat().map(at)), joined = join(lists[i].filter((b) => !later.has(at(b))))
        const boxes = isSpec(deck, p) ? [...group(joined.filter((b) => b.x < LEFT)), ...joined.filter((b) => b.x >= LEFT)] : joined
        if (boxes.length) used.push(v)
        // 화면 그림의 표시는 번호보다 아래에 그려 번호를 가리지 않습니다
        for (const b of boxes) (isSpec(deck, p) && b.x < LEFT ? under : over).push(...draw(p, b, v, ++no, inks))
      })
      const dot = p.nodes.findIndex((n) => String(n.key || '').startsWith(p.key + '/mark/')), cut = dot < 0 ? p.nodes.length : dot
      return Object.assign(p, { nodes: [...p.nodes.slice(0, cut), ...under, ...p.nodes.slice(cut), ...over], vers: used, marks: no })
    })
  }

  /** 흐름에 이어진 정책의 버전. 내용이 바뀌었거나 그 흐름에 새로 이어진 가장 최근 버전입니다 */
  function policyVersion(deck, vers, flow, id) {
    // 창에 나오는 이름과 내용만 비교합니다. 상태나 todo 만 바뀐 것은 창에서 볼 수 없습니다
    const text = (d) => { const p = d.policies.find((x) => x.id === id); return p && [p.m].concat(p.d).filter(Boolean).join('\n') }
    return vers.slice(after(flow, vers)).reverse().find((v) => {
      const was = v.deck.flows.find((f) => f.id === flow.id)
      return text(deck) !== text(v.deck) || !was || !was.policies.includes(id)
    })
  }

  /** 「더보기」에 적은 글의 버전. was[i] 는 vers[i] 로 고치기 직전에 있던 글의 목록이고, 장이 없었으면 null 입니다(새 장은 본문에서 한 번만 표시) */
  function textVersion(deck, vers, key, was, text) {
    for (let i = vers.length - 1; i >= after(itemOf(deck, { key }), vers); i--) {
      if (!was[i]) return undefined
      if (!was[i].has(text)) return vers[i]
    }
    return undefined
  }

  const api = { mark, policyVersion, textVersion }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else root.DeckChanges = api
})(typeof globalThis !== 'undefined' ? globalThis : this)
