const PLANNING = {"shell":{"logo":"product-planning 스킬"},"pageName":"product-planning 스킬 화면설계서","product":"product-planning 스킬"};
/*
 * deck.json → 그리기 목록. 화면(DOM)이나 Figma 기능을 쓰지 않으므로
 * 미리보기와 Figma 플러그인이 이 파일을 같이 씁니다.
 * 제품마다 다른 화면 틀(shell)은 planning.config.json 에서 받습니다.
 *
 * 결과: [{ key, name, w, h, nodes: [...], overflow }]
 * node: { type: rect | ellipse | line | text | poly, key?, ... }
 *   text.lines 는 이미 줄을 나눈 글입니다. 플러그인은 다시 줄을 나누지 않습니다.
 */
(function (root) {
  const C = {
    ink: '#1A1A1A', sub: '#6B6B6B', line: '#B8B8B8', head: '#DCDCDC', soft: '#F3F3F3',
    canvas: '#E4E4E4', mark: '#F25F5C', err: '#C62828', white: '#FFFFFF', mid: '#9A9A9A', dark: '#4A4A4A',
  }
  const W = 1920, H = 1080, M = 40, BOTTOM = 1044

  // ── 흐름의 화살표. 도형 이름(from, to)으로 적으면 도형의 자리에서 선을 계산하고, 좌표(p)로 적으면 그대로 씁니다
  const SIDES = { top: [0, -1], right: [1, 0], bottom: [0, 1], left: [-1, 0] }
  const FLOW = { x: M + 100, y: 150, w: W - 2 * M, h: 880, top: 110 }
  const swap = ([x, y]) => [y, x]
  /** a 의 out 쪽 가운데에서 b 의 in 쪽 가운데까지 가로세로로만 잇는 점들 */
  function route(a, out, b, into, gap) {
    const end = (n, [dx, dy]) => [n.x + n.w / 2 * (1 + dx), n.y + n.h / 2 * (1 + dy)]
    let A = end(a, SIDES[out]), B = end(b, SIDES[into]), da = SIDES[out], db = SIDES[into], ya = [a.y, a.y + a.h], yb = [b.y, b.y + b.h]
    // 세로로 나가면 가로세로를 바꿔 계산하고 되돌립니다. 아래는 가로로 나가는 경우만 봅니다
    const turn = da[0] === 0
    if (turn) { [A, B, da, db] = [A, B, da, db].map(swap); ya = [a.x, a.x + a.w]; yb = [b.x, b.x + b.w] }
    const g = gap || 40, ax = A[0] + da[0] * g
    let mid
    if (db[0] === 0) {
      const direct = (B[0] - A[0]) * da[0] > 0 && (A[1] - B[1]) * db[1] > 0, by = B[1] + db[1] * g
      mid = direct ? [[B[0], A[1]]] : [[ax, A[1]], [ax, by], [B[0], by]]
    } else if (da[0] === db[0]) {
      const x = da[0] > 0 ? Math.max(A[0], B[0]) + g : Math.min(A[0], B[0]) - g
      mid = [[x, A[1]], [x, B[1]]]
    } else if ((B[0] - A[0]) * da[0] > 0) {
      const x = gap ? ax : (A[0] + B[0]) / 2
      mid = Math.abs(A[1] - B[1]) < 1 ? [] : [[x, A[1]], [x, B[1]]]
    } else {
      // 뒤로 돌아가기: 두 도형 사이가 비었으면 그 사이로, 아니면 바깥으로 돕니다
      const y = ya[1] < yb[0] ? (ya[1] + yb[0]) / 2 : yb[1] < ya[0] ? (yb[1] + ya[0]) / 2 : Math.max(ya[1], yb[1]) + g, bx = B[0] + db[0] * g
      mid = [[ax, A[1]], [ax, y], [bx, y], [bx, B[1]]]
    }
    const p = [A, ...mid, B]
    return turn ? p.map(swap) : p
  }
  /** 화살표 하나의 점(p), Y · N 글자 자리(at), 잘못 적은 것(bad). p 가 없으면 그리지 않습니다 */
  function flowEdge(f, e) {
    const named = e.from !== undefined || e.to !== undefined, bad = []
    let p = e.p
    if (named) {
      const [a, b] = [e.from, e.to].map((id) => f.nodes.find((n) => n.id === id))
      if (e.p) bad.push('p 와 from · to 가운데 하나만 적습니다')
      if (!a) bad.push(`from 「${e.from}」 도형이 없습니다`)
      if (!b) bad.push(`to 「${e.to}」 도형이 없습니다`)
      if (a && a === b) bad.push('from 과 to 가 같습니다')
      for (const k of ['out', 'in']) if (e[k] !== undefined && !Object.hasOwn(SIDES, e[k])) bad.push(`${k} 은 top, right, bottom, left 가운데 하나입니다: ${e[k]}`)
      if (e.gap !== undefined && !(typeof e.gap === 'number' && e.gap > 0)) bad.push('gap 은 0보다 큰 숫자입니다')
      for (const n of new Set([a, b])) if (n && f.nodes.filter((x) => x.id === n.id).length > 1) bad.push(`도형 이름 「${n.id}」 가 겹칩니다`)
      if (bad.length) return { bad }
      // 위아래로 놓인 도형은 세로로, 나머지는 가로로 잇습니다
      const over = a.x < b.x + b.w && b.x < a.x + a.w
      const [o, i] = over ? (b.y >= a.y ? ['bottom', 'top'] : ['top', 'bottom']) : b.x > a.x ? ['right', 'left'] : ['left', 'right']
      p = route(a, e.out || o, b, e.in || i, e.gap)
      const hits = f.nodes.filter((n) => p.some((q, k) => {
        if (!k) return false
        const r = p[k - 1], in1 = (d, at, size) => Math.max(q[d], r[d]) > at + 2 && Math.min(q[d], r[d]) < at + size - 2
        return in1(0, n.x, n.w) && in1(1, n.y, n.h)
      }))
      if (hits.length) bad.push(`도형 ${hits.map((n) => `「${n.id}」`).join(', ')} 위를 지나갑니다. out, in, gap 으로 길을 바꾸거나 도형을 옮기세요`)
      const left = M - FLOW.x, top = FLOW.top - FLOW.y
      if (p.some(([x, y]) => x < left || x > left + FLOW.w || y < top || y > top + FLOW.h)) bad.push('그리는 영역을 벗어납니다. out, in, gap 으로 길을 바꾸거나 도형을 옮기세요')
    } else if (!Array.isArray(p) || p.length < 2) return { bad: ['from · to 나 p 를 적습니다'] }
    const [[x, y], [x2, y2]] = p, half = (d) => Math.sign(d) * Math.min(Math.abs(d) / 2, 60)
    return { p, bad, at: e.at || (Math.abs(x2 - x) >= Math.abs(y2 - y) ? [x + half(x2 - x), y - 20] : [x + 20, y + half(y2 - y)]) }
  }

  const charW = (ch) => (/[ᄀ-ᇿ　-鿿가-힯＀-￯]/.test(ch) ? 0.93 : ch === ' ' ? 0.27 : /[A-Z0-9]/.test(ch) ? 0.62 : 0.54)
  const textW = (t, s) => [...t].reduce((a, c) => a + charW(c), 0) * s
  function wrap(t, w, s) {
    const out = []
    for (const para of String(t).split('\n')) {
      let cur = ''
      for (const word of para.split(' ')) {
        const next = cur ? cur + ' ' + word : word
        if (textW(next, s) <= w) { cur = next; continue }
        if (cur) out.push(cur)
        cur = ''
        for (const ch of word) {
          if (textW(cur + ch, s) > w) { out.push(cur); cur = '' }
          cur += ch
        }
      }
      out.push(cur)
    }
    return out
  }

  const SHELL = { logo: '', tabs: [], title: '', navBack: '', navTitle: '', navSubtitle: '' }

  /** 흩어진 todo 를 [번호, 위치, 할 일] 줄로 모읍니다. todo 를 떼어 낸 정본(reader.cjs)에는 원래 목록이 todoKept 에 있습니다 */
  function todoRows(deck) {
    const from = deck.todoKept || deck
    const all = [...from.flows.map((f) => [`${f.id} ${f.title}`, f.todo]), ...from.policies.map((p) => [`${p.id} ${p.m}`, p.todo]), ...from.specs.map((s) => [`${s.id} ${s.page}`, s.todo])]
    return all.flatMap(([at, todo]) => (todo || []).map((t) => [at, t])).map((r, i) => [String(i + 1), ...r])
  }

  function build(deck, shell, opt = {}) {
    const sh = Object.assign({}, SHELL, shell)
    const pages = []
    let page
    const newPage = (key, name) => {
      page = { key, name, w: W, h: H, nodes: [], overflow: [] }
      pages.push(page)
    }
    const add = (n) => { page.nodes.push(n); return n }
    const rect = (x, y, w, h, fill, stroke, o = {}) => add({ type: 'rect', x, y, w, h, fill, stroke, ...o })
    const line = (x1, y1, x2, y2, stroke = C.line, o = {}) => add({ type: 'line', x1, y1, x2, y2, stroke, ...o })
    /** 상자 안에 글을 놓습니다. a: l c r, v: t m */
    const text = (t, x, y, w, h, o = {}) => {
      const s = o.s || 14, lh = o.lh || Math.round(s * 1.42)
      const lines = wrap(t, w, s)
      const th = lines.length * lh
      if (th > h + 1) page.overflow.push(String(t).slice(0, 24))
      const ty = o.v === 'm' ? y + (h - th) / 2 : y
      return add({ type: 'text', x, y: ty, w, h: th, lines, s, lh, b: !!o.b, color: o.c || C.ink, a: o.a || 'l', strike: o.strike, key: o.key })
    }
    const title = (t, sub) => {
      text(t, M, 34, 1200, 56, { s: 38, b: 1 })
      if (sub) text(sub, 900, 56, W - M - 900, 24, { s: 14, a: 'r', c: C.sub })
    }

    // ── 표: 왼쪽 열부터 같은 값이면 합칩니다(merge = 합칠 열 수). 넘치면 다음 장으로 잇습니다.
    const cellLines = (v, w, s) => (Array.isArray(v) ? v.flatMap((t) => wrap('· ' + t, w, s)) : wrap(v, w, s))
    function table({ key, name, sub, cols, rows, merge = 0, y = 110, s = 15, pad = 8, minH = 30, onOverflow }) {
      const lh = Math.round(s * 1.42)
      const xs = [M]; cols.forEach((c) => xs.push(xs[xs.length - 1] + c.w))
      const head = (y0) => {
        cols.forEach((c, i) => { rect(xs[i], y0, c.w, 38, C.head, C.line); text(c.t, xs[i] + 6, y0, c.w - 12, 38, { s, b: 1, a: 'c', v: 'm' }) })
        return y0 + 38
      }
      let cy = head(y), part = 1
      let open = [] // 합치는 열마다 { v, y }
      const closeCols = (from) => {
        for (let i = from; i < merge; i++) {
          if (!open[i]) continue
          rect(xs[i], open[i].y, cols[i].w, cy - open[i].y, C.white, C.line)
          text(open[i].v, xs[i] + 8, open[i].y, cols[i].w - 16, cy - open[i].y, { s, a: 'c', v: 'm' })
          open[i] = null
        }
      }
      for (const r of rows) {
        const cells = r.cells || r
        const h = Math.max(minH, ...cells.map((v, i) => (i < merge || v === '/' ? 0 : cellLines(v, cols[i].w - 20, s).length * lh + pad * 2)))
        if (cy + h > BOTTOM) {
          closeCols(0); part++
          newPage(`${key}/${part}`, `${name} (${part})`); title(`${name} (${part})`, sub); cy = head(110)
        }
        for (let i = 0; i < merge; i++) if (!open[i] || open[i].v !== cells[i]) { closeCols(i); for (let j = i; j < merge; j++) open[j] = { v: cells[j], y: cy }; break }
        cells.forEach((v, i) => {
          if (i < merge) return
          rect(xs[i], cy, cols[i].w, h, C.white, C.line, { key: r.key && i === merge ? r.key : undefined })
          if (v === '/') return line(xs[i], cy + h, xs[i] + cols[i].w, cy, C.line, { dash: 1 })
          text(cellLines(v, cols[i].w - 20, s).join('\n'), xs[i] + 10, cy, cols[i].w - 18, h, { s, a: cols[i].c ? 'c' : 'l', v: 'm', c: v === 'X' ? C.err : undefined })
        })
        cy += h
      }
      closeCols(0)
      return cy
    }

    // ── 00 표지
    newPage('cover', '표지')
    rect(0, 0, W, H, C.white)
    rect(M + 80, 330, 12, 190, C.mark)
    text(deck.meta.title, 160, 330, 1500, 100, { s: 68, b: 1 })
    text(deck.meta.subtitle, 160, 440, 1500, 50, { s: 28, c: C.sub })
    // 개요가 여러 줄이면 칸을 늘립니다
    let cy = 640
    for (const [k, v] of [['버전', deck.meta.version], ['작성일', deck.meta.date], ['작성자', deck.meta.author], ['개요', deck.meta.scope]]) {
      const h = Math.max(48, wrap(v, 930, 16).length * 23 + 24)
      rect(160, cy, 160, h, C.head, C.line); text(k, 170, cy, 140, h, { s: 16, b: 1, a: 'c', v: 'm' })
      rect(320, cy, 960, h, C.white, C.line); text(v, 336, cy, 930, h, { s: 16, v: 'm' })
      cy += h
    }

    // ── 01 버전 관리
    newPage('history', '버전 관리'); title('버전 관리')
    table({ key: 'history', name: '버전 관리', cols: deck.history.columns, rows: deck.history.rows })

    // ── 02 메뉴 구조
    newPage('menu', '메뉴 구조'); title('메뉴 구조')
    {
      // 묶음이 4개까지는 너비 380, 더 많으면 줄입니다
      const gs = deck.menu.groups, n = Math.max(gs.length, 1), bw = Math.min(380, (W - 2 * M - 24 * (n - 1)) / n), gap = n > 1 ? (W - 2 * M - bw * n) / (n - 1) : 0
      const left = n > 1 ? M : W / 2 - bw / 2
      const cx = W / 2
      rect(cx - 150, 120, 300, 52, C.ink); text(deck.menu.root, cx - 150, 120, 300, 52, { s: 18, b: 1, a: 'c', v: 'm', c: C.white })
      line(cx, 172, cx, 206); if (n > 1) line(M + bw / 2, 206, W - M - bw / 2, 206)
      const item = ([t, id], x, y, w) => {
        rect(x, y, w, 44, C.white, C.ink, { key: 'menu/' + id })
        text(t, x + 14, y, w - 140, 44, { s: 15, v: 'm' }); text(id, x + w - 126, y, 112, 44, { s: 13, a: 'r', v: 'm', c: C.sub })
      }
      gs.forEach((g, i) => {
        const x = left + i * (bw + gap)
        line(x + bw / 2, 206, x + bw / 2, 236)
        rect(x, 236, bw, 60, C.ink); text(g.t, x, 240, bw, 30, { s: 18, b: 1, a: 'c', v: 'm', c: C.white }); text(g.note, x, 268, bw, 22, { s: 13, a: 'c', c: '#D0D0D0' })
        g.items.forEach((it, j) => item(it, x, 308 + j * 52, bw))
      })
      const extra = (deck.menu.extra || {}).items || [], egap = (W - 2 * M - 380 * 4) / 3
      const ey = Math.max(760, 340 + Math.max(0, ...gs.map((g) => g.items.length)) * 52)
      if (extra.length) text(deck.menu.extra.t, M, ey, 600, 30, { s: 18, b: 1 })
      extra.forEach((it, j) => item(it, M + (j % 4) * (380 + egap), ey + 42 + Math.floor(j / 4) * 56, 380))
      if (ey - 32 > BOTTOM || (extra.length && ey + 42 + Math.ceil(extra.length / 4) * 56 > H)) page.overflow.push('메뉴 구조의 화면이 많아 넘침')
    }

    // ── 03 화면 목록
    newPage('screens', '화면 목록'); title('화면 목록', `전체 ${deck.screens.length}개`)
    table({ key: 'screens', name: '화면 목록', merge: 1, s: 14, pad: 4, minH: 29, rows: deck.screens.map((r) => ({ cells: r, key: 'screens/' + r[1] })),
      cols: [{ t: '대메뉴', w: 200 }, { t: '화면 ID', w: 170, c: 1 }, { t: '화면 이름', w: 300 }, { t: '설명', w: 480 }, { t: '연관 화면', w: 470 }, { t: '상태', w: 220, c: 1 }] })

    // ── 04 주요 프로세스
    for (const f of deck.flows) {
      newPage('flow/' + f.id, '주요 프로세스 ' + f.id); title('주요 프로세스 · ' + f.title, f.screens)
      const ox = FLOW.x, oy = FLOW.y
      rect(M, FLOW.top, FLOW.w, FLOW.h, C.white, C.line)
      for (const e of f.edges) {
        const way = flowEdge(f, e)
        if (!way.p) continue // 잘못 적은 화살표는 build.cjs 가 「고칠 것」으로 알립니다
        const p = way.p.map(([x, y]) => [x + ox, y + oy])
        for (let i = 1; i < p.length; i++) line(p[i - 1][0], p[i - 1][1], p[i][0], p[i][1], C.ink, { arrow: i === p.length - 1 ? 1 : 0, sw: 1.5 })
        if (e.t) text(e.t, way.at[0] + ox - 12, way.at[1] + oy - 12, 24, 24, { s: 16, b: 1, a: 'c', v: 'm', c: C.err })
      }
      for (const n of f.nodes) {
        const x = n.x + ox, y = n.y + oy, key = f.id + '/' + n.id
        if (n.k === 'if') add({ type: 'poly', key, fill: C.white, stroke: C.ink, pts: [[x + n.w / 2, y], [x + n.w, y + n.h / 2], [x + n.w / 2, y + n.h], [x, y + n.h / 2]] })
        else rect(x, y, n.w, n.h, n.k === 'step' ? C.white : n.k === 'msg' ? '#FDF1F0' : C.head, n.k === 'msg' ? C.mark : C.ink, { key, r: n.k === 'start' || n.k === 'end' ? 30 : n.k === 'step' ? 0 : 12 })
        text(n.t, x + 14, y, n.w - 28, n.h, { s: n.k === 'msg' ? 14 : 16, a: n.k === 'msg' ? 'l' : 'c', v: 'm', b: n.k === 'start' || n.k === 'end' || n.k === 'state' })
      }
      // 관련 정책을 「더보기」로 옮기면(opt.flowPoliciesInMore) 아래 자리는 다른 내용을 넣을 수 있게 빈 글로 남깁니다
      const more = opt.flowPoliciesInMore
      text(more ? '' : '관련 정책  ' + f.policies.map((id) => `${id} ${(deck.policies.find((p) => p.id === id) || {}).m || ''}`).join('  |  '), M, 1006, 1600, 28, { s: 15, c: C.sub, key: more ? f.id + '/footer' : undefined })
    }

    // ── 05 정책
    newPage('policies', '정책 리스트'); title('정책 리스트', '화면설계서는 정책 ID로 이 표를 가리킵니다')
    table({ key: 'policies', name: '정책 리스트', merge: 1, rows: deck.policies.map((p) => ({ cells: [p.g, p.id, p.m, p.d, p.s], key: 'policies/' + p.id })),
      cols: [{ t: '대구분', w: 200 }, { t: '정책 ID', w: 130, c: 1 }, { t: '중구분', w: 240, c: 1 }, { t: '내용', w: 1090 }, { t: '상태', w: 180, c: 1 }] })

    // ── 06 권한
    {
      const pm = deck.permissions
      newPage('permissions', '권한 정의'); title('권한 정의', 'O 가능   X 불가   △ 조건부   빗금 해당 없음')
      table({ key: 'permissions', name: '권한 정의', merge: 2, s: 15, pad: 6, minH: 38,
        cols: [{ t: '대분류', w: 200 }, { t: '중분류', w: 220 }, { t: '역할', w: 240, c: 1 }, ...pm.acts.map((t) => ({ t, w: 130, c: 1 })), { t: '비고', w: 660 }],
        rows: pm.rows.flatMap((r) => r.v.map((v, i) => [r.g, r.m, pm.roles[i], ...[...v].map((c) => (c === '-' ? '/' : c)), i === (r.ni || 0) ? r.n : ''])) })
    }

    // ── 07 필수값
    {
      newPage('validations', '필수값 정의'); title('필수값 정의')
      const cols = [{ t: '번호', w: 90, c: 1 }, { t: '상황', w: 460 }, { t: '안내 문구', w: 620 }, { t: '처리 결과', w: 480 }, { t: '화면', w: 190, c: 1 }]
      // 매뉴얼 보기는 줄에 이름표를 붙여, 「개발 예정」을 그 줄이 있는 장에 둡니다
      const rows = (a, kind) => a.map((r, i) => { const cells = [String(i + 1), r.s, r.m, r.r, r.at]; return opt.manual ? { cells, key: `row/${kind}/${i}` } : cells })
      text('필수 입력 항목', M, 108, 600, 28, { s: 19, b: 1 })
      const y = table({ key: 'validations', name: '필수값 정의', cols, rows: rows(deck.validations.required, 'required'), y: 144, minH: 46 })
      let cy = y + 40
      if (cy + 200 > BOTTOM) { newPage('validations/check', '필수값 정의 유효성 확인'); title('필수값 정의'); cy = 108 }
      text('유효성 확인', M, cy, 600, 28, { s: 19, b: 1 })
      table({ key: 'validations/check', name: '필수값 정의 유효성 확인', cols, rows: rows(deck.validations.check, 'check'), y: cy + 36, minH: 46 })
    }

    // ── 08 화면설계서
    for (const sp of deck.specs) {
      const key = `${sp.id}/${sp.page}`
      newPage(key, `${sp.id} ${sp.title} · ${sp.page}`)
      const hcell = (x, y, w, t, head) => { rect(x, y, w, 36, head ? C.head : C.white, C.line); text(t, x + 10, y, w - 20, 36, { s: 14, b: head, v: 'm' }) }
      // 매뉴얼 보기(opt.manual)는 작성자, 주소, 이동, 정책, 확인 사항, 연관 API 를 그리지 않습니다
      const man = opt.manual, name = [[90, '화면 이름', 1], [man ? 660 : 430, `${sp.title} · ${sp.page}`], [90, '화면 ID', 1], [200, sp.id]], date = [[80, '날짜', 1], [200, deck.meta.date]]
      const where = [[90, '메뉴 경로', 1], [man ? 870 : 430, sp.menu]], role = [[80, '권한', 1], [280, sp.role]]
      ;[man ? [...name, ...date] : [...name, [80, '작성자', 1], [150, deck.meta.author], ...date],
        man ? [...where, ...role] : [...where, [90, '주소', 1], [350, sp.path], ...role],
        [[90, '목적', 1], [1230, sp.purpose]]].forEach((r, i) => { let x = M; r.forEach(([w, t, h]) => { hcell(x, M + i * 36, w, t, h); x += w }) })

      const CY = 160
      rect(M, CY, 1320, 884, C.canvas, C.dark)
      const marks = []
      for (const f of sp.frames) {
        const fx = M + f.x, fy = CY + f.y - 12
        text(f.title, fx, fy - 26, f.w, 22, { s: 15, b: 1 })
        rect(fx, fy, f.w, f.h, f.dim ? '#BDBDBD' : C.white, C.mid, { key: `${key}/frame/${f.title}` })
        if (f.shell) {
          rect(fx, fy, f.w, 40, C.dark); if (sh.logo) text(sh.logo, fx + 16, fy, Math.max(60, textW(sh.logo, 15) + 4), 40, { s: 15, b: 1, v: 'm', c: C.white })
          rect(fx, fy + 40, 56, f.h - 40, C.soft, C.line); for (let i = 0; i < 5; i++) rect(fx + 18, fy + 62 + i * 38, 20, 20, C.head, C.mid, { r: 4 })
          const tabs = sh.tabs, space = tabs.includes(f.shell)
          if (f.nav) {
            // 왼쪽 설정 메뉴: 내용은 x 290 부터 그립니다
            if (sh.navBack) text(sh.navBack, fx + 80, fy + 50, 186, 20, { s: 13, c: C.sub }); if (sh.navTitle) text(sh.navTitle, fx + 80, fy + 76, 180, 22, { s: 15, b: 1 }); if (sh.navSubtitle) text(sh.navSubtitle, fx + 80, fy + 98, 180, 18, { s: 12, c: C.sub })
            f.nav.forEach((t, i) => { if (t === f.shell) rect(fx + 72, fy + 126 + i * 36, 190, 32, C.head, null, { r: 4 }); text(t, fx + 84, fy + 126 + i * 36, 170, 32, { s: 14, v: 'm', b: t === f.shell }) })
            line(fx + 274, fy + 40, fx + 274, fy + f.h)
          }
          text(space ? sh.title || f.shell : f.shell, fx + (f.nav ? 290 : 80), fy + 54, 300, 28, { s: 18, b: 1 })
          let tx = fx + 80
          for (const t of space ? tabs : []) {
            const w = textW(t, 14) + 4, on = t === f.shell
            text(t, tx, fy + 102, w, 22, { s: 14, b: on, c: on ? C.ink : C.sub }); if (on) rect(tx, fy + 127, w, 3, C.ink)
            tx += w + 24
          }
          if (space) line(fx + 56, fy + 130, fx + f.w, fy + 130)
        }
        for (const e of f.els) { draw(e, fx + e.x, fy + e.y); if (e.n) marks.push([e, fx + e.x - (e.k === 'text' ? 18 : 0), fy + e.y + (e.k === 'text' ? 9 : 0)]) }
      }
      // 번호는 맨 위에 그립니다
      for (const [e, x, y] of marks) {
        const note = sp.notes.find((n) => n.no === e.n)
        add({ type: 'ellipse', x: x - 14, y: y - 12, w: 26, h: 26, fill: C.mark, stroke: C.white, key: `${key}/mark/${note ? note.id : e.n}` })
        text(String(e.n), x - 14, y - 12, 26, 26, { s: 13, b: 1, a: 'c', v: 'm', c: C.white })
      }

      // 설명 표
      const px = 1380, pw = 500, s = 13, lh = 18
      let y = M
      const bar = (t) => { rect(px, y, pw, 32, C.head, C.line); text(t, px, y, pw, 32, { s: 14, b: 1, a: 'c', v: 'm' }); y += 32 }
      bar('설명')
      for (const n of sp.notes) {
        const refs = [n.w && '조건: ' + n.w, !man && n.p && '정책 ' + n.p.join(', '), !man && n.to && '이동 ' + n.to.join(', ')].filter(Boolean).join('  |  ')
        const d = wrap(n.d, 340, s), r = refs ? wrap(refs, 340, 12) : [], t = wrap(n.t, 96, s)
        const h = Math.max(t.length * lh, d.length * lh + r.length * 17) + 12
        rect(px, y, 34, h, C.white, C.line, { key: `${key}/note/${n.id}` }); text(String(n.no), px, y, 34, h, { s: 14, b: 1, a: 'c', v: 'm', c: C.err })
        rect(px + 34, y, 112, h, C.white, C.line); text(t.join('\n'), px + 42, y, 100, h, { s, lh, b: 1, v: 'm' })
        rect(px + 146, y, pw - 146, h, C.white, C.line); text(d.join('\n'), px + 154, y + 6, 344, d.length * lh, { s, lh })
        if (r.length) text(r.join('\n'), px + 154, y + 6 + d.length * lh, 344, r.length * 17, { s: 12, lh: 17, c: C.sub })
        y += h
      }
      const block = (name, t) => {
        bar(name); const l = wrap(t, pw - 24, s), h = l.length * lh + 12
        rect(px, y, pw, h, C.white, C.line); text(l.join('\n'), px + 10, y + 6, pw - 16, l.length * lh, { s, lh }); y += h
      }
      if (!man && sp.checks.length) block('확인 사항', sp.checks.map((c) => '· ' + c).join('\n'))
      if (!man) block('연관 API', sp.apis.join(', ') || '없음')
      if (y > BOTTOM + 1) page.overflow.push(`설명 표 ${Math.round(y - BOTTOM)}px 넘침`)
    }

    // ── 09 확인 질문
    newPage('questions', '확인 질문'); title('확인 질문', '답이 정해지면 이 표에서 지우고 본문에 반영합니다')
    table({ key: 'questions', name: '확인 질문', rows: deck.questions.map((q, i) => [String(i + 1), q.q, q.d, q.who]), minH: 52,
      cols: [{ t: '번호', w: 90, c: 1 }, { t: '질문', w: 380 }, { t: '내용', w: 1170 }, { t: '답할 사람', w: 200, c: 1 }] })

    // ── 할 일(opt.todoPage). 화면, 흐름, 정책에 적은 todo 를 한 장에 모읍니다
    const todos = opt.todoPage ? todoRows(deck) : []
    if (todos.length) {
      newPage('todos', '할 일'); title('할 일', '정했지만 아직 만들지 않은 것입니다. 마치면 지웁니다')
      table({ key: 'todos', name: '할 일', rows: todos, minH: 40, cols: [{ t: '번호', w: 90, c: 1 }, { t: '위치', w: 520 }, { t: '할 일', w: 1230 }] })
    }

    // ── 10 용어집
    if (deck.glossary) {
      const g = deck.glossary, plain = (v) => String(v).replace(/\*\*|`/g, ''), clean = (rows) => rows.map((r) => r.map(plain))
      /** 한 장에 표를 이어 놓고, 자리가 모자라면 다음 장으로 넘깁니다. */
      const sheet = (key, name, sub, all) => {
        const parts = all.filter(([, , rows]) => rows.length)
        if (!parts.length) return
        newPage(key, name); title(name, sub)
        let y = 108
        parts.forEach(([t, cols, rows], i) => {
          if (i && y + 190 > BOTTOM) { newPage(`${key}/part${i + 1}`, `${name} · ${t}`); title(name, sub); y = 108 }
          text(t, M, y, 900, 28, { s: 19, b: 1 })
          y = table({ key: `${key}/${i + 1}`, name: `${name} · ${t}`, cols, rows: clean(rows), y: y + 36 }) + 36
        })
      }
      sheet('glossary/rules', '용어집 · 원칙과 문체', g.status, [
        ['기준', [{ t: '번호', w: 90, c: 1 }, { t: '내용', w: 1750 }], g.notes.map((n, i) => [i + 1, n])],
        ['쓰는 원칙', [{ t: '원칙', w: 420 }, { t: '내용', w: 1420 }], g.rules],
        ['문체 예시', [{ t: '쓰지 않는 표현', w: 920 }, { t: '쓰는 표현', w: 920 }], g.style]])
      sheet('glossary/ui', '용어집 · 화면 용어', '', [
        ['화면 문구', [{ t: '이전 문구', w: 500 }, { t: '쓰는 문구', w: 420 }, { t: '쓰는 곳', w: 920 }], g.ui],
        ['통일한 문구', [{ t: '섞여 있던 문구', w: 920 }, { t: '쓰는 문구', w: 920 }], g.unified],
        ['구분해서 쓰는 말', [{ t: '용어', w: 500 }, { t: '뜻', w: 1340 }], g.distinct]])
      sheet('glossary/doc', '용어집 · 문서 용어', '', [
        ['컴포넌트 · 영역 이름', [{ t: '쓰는 말', w: 920 }, { t: '쓰지 않는 말', w: 920 }], g.doc],
        ['리뷰할 것', [{ t: '확인할 내용', w: 800 }, { t: '제안', w: 800 }, { t: '결정', w: 240 }], g.reviews]])
    }
    return pages

    // ── 와이어프레임 부품
    function draw(e, x, y) {
      const { w, h } = e
      const tx = (t, dx, dy, tw, th, o) => text(t, x + dx, y + dy, tw, th, o)
      const col = { sub: C.sub, err: C.err }[e.c]
      switch (e.k) {
        case 'hit': return rect(x, y, w, h, null, C.mark, { dash: 1 })
        case 'text': return tx(e.t, 0, 0, w, h, { s: e.s || 14, b: e.b, a: e.a, c: col, lh: 20 + ((e.s || 14) > 16 ? 8 : 0) })
        case 'box': return rect(x, y, w, h, C.soft, C.line, { r: 6 })
        case 'card': rect(x, y, w, h, C.white, C.line, { r: 6 }); if (e.t) tx(e.t, 18, 12, w - 36, 22, { s: 15, b: 1 }); return
        case 'note': rect(x, y, w, h, C.white, C.mid, { r: 6, dash: 1 }); return tx(e.t, 10, 0, w - 20, h, { a: 'c', v: 'm', c: C.sub })
        case 'button': rect(x, y, w, h, e.on ? C.dark : C.white, e.on ? C.dark : C.mid, { r: 4 }); return tx(e.t, 2, 0, w - 4, h, { s: 13, a: 'c', v: 'm', c: e.on ? C.white : C.ink })
        case 'input': rect(x, y, w, h, C.white, C.mid, { r: 4 }); return tx(e.t, 18, 0, w - 24, h, { v: 'm', c: C.sub })
        case 'select': rect(x, y, w, h, C.white, C.mid, { r: 4 }); tx(e.t, 18, 0, w - 40, h, { v: 'm' }); return caret(x + w - 18, y + h / 2)
        case 'avatars': return e.t.split(',').forEach((t, i) => avatar(x + i * 30, y + (h - 28) / 2, 28, t))
        case 'tabs': return e.t.split(',').forEach((t, i) => { rect(x + i * 62, y, 58, h, i ? C.white : C.head, C.line, { r: 4 }); tx(t, i * 62, 0, 58, h, { s: 13, a: 'c', v: 'm', b: !i }) })
        case 'chips': return e.t.split(',').forEach((t, i) => { rect(x + i * 36, y, 32, h, [C.head, '#C4C4C4', C.dark][i], null, { r: 4 }); tx(t, i * 36, 0, 32, h, { s: 13, b: 1, a: 'c', v: 'm', c: i === 2 ? C.white : C.ink }) })
        case 'legend': return e.v.forEach(([t, n], i) => { rect(x, y + i * 32 + 4, 14, 14, SHADE[i], null, { r: 2 }); tx(`${t}  ${n}`, 24, i * 32, w - 24, 22, {}) })
        case 'donut': {
          const sum = e.v.reduce((a, b) => a + b, 0); let a = 0
          e.v.forEach((v, i) => { add({ type: 'arc', x, y, w, h, from: a / sum, to: (a + v) / sum, inner: 0.62, fill: SHADE[i] }); a += v })
          return tx(e.t, 0, 0, w, h, { s: 26, b: 1, a: 'c', v: 'm' })
        }
        case 'vbars': {
          const max = Math.max(...e.v.map((v) => v[1]), 1), step = w / e.v.length
          line(x, y + h - 24, x + w, y + h - 24)
          return e.v.forEach(([t, n], i) => {
            const bh = (n / max) * (h - 48), bx = i * step + step / 2 - 20
            if (n) rect(x + bx, y + h - 24 - bh, 40, bh, C.mid)
            tx(String(n), i * step, h - 24 - bh - 20, step, 18, { s: 12, a: 'c' }); tx(t, i * step, h - 21, step, 18, { s: 12, a: 'c', c: C.sub })
          })
        }
        case 'hbars': {
          const sum = e.v.reduce((a, v) => a + v[1], 0), rh = h / e.v.length
          return e.v.forEach(([t, n], i) => {
            const cy = i * rh + rh / 2
            tx(t, 0, cy - 10, 90, 20, { s: 13 }); rect(x + 100, y + cy - 6, w - 210, 12, C.head); rect(x + 100, y + cy - 6, ((w - 210) * n) / sum, 12, C.mid)
            tx(`${Math.round((n / sum) * 100)}% · ${n}건`, w - 100, cy - 10, 100, 20, { s: 13, a: 'r', c: C.sub })
          })
        }
        case 'stack': {
          const sum = e.v.reduce((a, b) => a + b, 0); let a = 0
          tx(e.t, 0, 0, 90, h, { s: 13, v: 'm' })
          return e.v.forEach((v, i) => { const bw = ((w - 100) * v) / sum; rect(x + 100 + a, y + 4, bw, h - 8, SHADE[2 - i]); a += bw })
        }
        case 'row': {
          const [ty, id, t, epic, st, due, pt, who] = e.v, done = st === '완료', o = { s: 13, v: 'm' }
          rect(x, y, w, h, C.white, C.line)
          for (let i = 0; i < 6; i++) add({ type: 'ellipse', x: x + 17 + (i % 2) * 6, y: y + 12 + Math.floor(i / 2) * 6, w: 3, h: 3, fill: C.mid })
          rect(x + 40, y + 12, 16, 16, ty === 'Bug' ? C.dark : C.mid, null, { r: 3 }); tx(id, 68, 0, 70, h, { ...o, c: C.sub, strike: done }); tx(t, 140, 0, 420, h, o)
          if (epic !== '-') { rect(x + 620, y + 9, 64, 22, C.head, null, { r: 4 }); tx(epic, 620, 9, 64, 22, { s: 12, a: 'c', v: 'm' }) }
          rect(x + 720, y + 8, 84, 24, C.soft, C.line, { r: 4 }); tx(st, 720, 8, 84, 24, { s: 12, a: 'c', v: 'm' })
          tx(due, 830, 0, 100, h, o); rect(x + 960, y + 9, 34, 22, C.soft, C.line, { r: 11 }); tx(pt, 960, 9, 34, 22, { s: 12, a: 'c', v: 'm' })
          tx('=', 1020, 0, 20, h, { ...o, c: C.sub }); avatar(x + 1070, y + 8, 24, who); return tx('⋯', 1136, 0, 20, h, o)
        }
        case 'dialog': rect(x, y, w, h, C.white, C.dark, { r: 8 }); tx(e.t, 28, 20, w - 80, 28, { s: 18, b: 1 }); line(x + w - 40, y + 26, x + w - 26, y + 40, C.dark); return line(x + w - 26, y + 26, x + w - 40, y + 40, C.dark)
        case 'field': tx(e.t, 14, 0, w - 14, 22, { b: 1 }); rect(x, y + 26, w, h - 26, C.white, C.mid, { r: 4 }); if (e.v) tx(e.v, 12, 26, w - 40, h - 26, { v: 'm' }); if (e.caret) caret(x + w - 20, y + 26 + (h - 26) / 2); return
        case 'table': {
          // cols: [[제목, 너비], ...], rows: [[글, ...], ...]. 한 줄은 rh(기본 36)
          const rh = e.rh || 36
          rect(x, y, w, rh, C.head, C.line)
          let cx = 0
          e.cols.forEach(([t, cw], i) => {
            tx(t, cx + 10, 0, cw - 12, rh, { s: 13, b: 1, v: 'm' })
            e.rows.forEach((r, j) => { if (!i) rect(x, y + (j + 1) * rh, w, rh, C.white, C.line); tx(r[i] === undefined ? '' : r[i], cx + 10, (j + 1) * rh, cw - 12, rh, { s: 13, v: 'm' }) })
            cx += cw
          })
          if (cx > w + 1 || (e.rows.length + 1) * rh > h + 1) page.overflow.push('표 크기 ' + e.cols[0][0])
          return
        }
        case 'check': // 체크박스, round 는 라디오
          if (e.round) { add({ type: 'ellipse', x, y: y + h / 2 - 8, w: 16, h: 16, fill: C.white, stroke: C.dark }); if (e.on) add({ type: 'ellipse', x: x + 4, y: y + h / 2 - 4, w: 8, h: 8, fill: C.dark }) }
          else rect(x, y + h / 2 - 8, 16, 16, e.on ? C.dark : C.white, C.dark, { r: 3 })
          return tx(e.t || '', 24, 0, w - 24, h, { v: 'm' })
        case 'toggle': rect(x, y, 40, 22, e.on ? C.dark : C.head, C.mid, { r: 11 }); return add({ type: 'ellipse', x: x + (e.on ? 20 : 2), y: y + 2, w: 18, h: 18, fill: C.white, stroke: C.mid })
        case 'menu': { // 열린 메뉴. t 는 쉼표로 나눈 항목
          const items = e.t.split(','), rh = h / items.length
          rect(x, y, w, h, C.white, C.dark, { r: 6 }); return items.forEach((t, i) => tx(t, 14, i * rh, w - 24, rh, { v: 'm' }))
        }
        case 'badge': rect(x, y, w, h, C.head, null, { r: 4 }); return tx(e.t, 2, 0, w - 4, h, { s: 12, a: 'c', v: 'm' })
        default: page.overflow.push('모르는 부품 ' + e.k)
      }
    }
    function caret(x, y) { add({ type: 'poly', fill: C.dark, pts: [[x - 5, y - 3], [x + 5, y - 3], [x, y + 4]] }) }
    function avatar(x, y, d, t) { add({ type: 'ellipse', x, y, w: d, h: d, fill: t === '미' ? C.white : C.head, stroke: C.mid }); text(t, x, y, d, d, { s: 12, a: 'c', v: 'm' }) }
  }
  const SHADE = ['#DCDCDC', '#9A9A9A', '#4A4A4A']

  /** 미리보기용. Figma 플러그인은 nodes 를 바로 씁니다. */
  function toSvg(p) {
    const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    const n2 = (v) => Math.round(v * 100) / 100
    const st = (n) => (n.stroke ? ` stroke="${n.stroke}" stroke-width="${n.sw || 1}"${n.dash ? ' stroke-dasharray="5 4"' : ''}` : '')
    const id = (n) => (n.key ? ` id="${esc(n.key)}"` : '')
    const shape = (n) => {
      if (n.type === 'rect') return `<rect${id(n)} x="${n2(n.x)}" y="${n2(n.y)}" width="${n2(n.w)}" height="${n2(n.h)}"${n.r ? ` rx="${n.r}"` : ''} fill="${n.fill || 'none'}"${st(n)}/>`
      if (n.type === 'ellipse') return `<ellipse${id(n)} cx="${n2(n.x + n.w / 2)}" cy="${n2(n.y + n.h / 2)}" rx="${n.w / 2}" ry="${n.h / 2}" fill="${n.fill}"${st(n)}/>`
      if (n.type === 'poly') return `<polygon${id(n)} points="${n.pts.map((q) => q.map(n2).join(',')).join(' ')}" fill="${n.fill}"${st(n)}/>`
      if (n.type === 'line') {
        let head = ''
        if (n.arrow) {
          const a = Math.atan2(n.y2 - n.y1, n.x2 - n.x1), q = (d) => `${n2(n.x2 - 11 * Math.cos(a + d))},${n2(n.y2 - 11 * Math.sin(a + d))}`
          head = `<polygon points="${n2(n.x2)},${n2(n.y2)} ${q(0.42)} ${q(-0.42)}" fill="${n.stroke}"/>`
        }
        return `<line x1="${n2(n.x1)}" y1="${n2(n.y1)}" x2="${n2(n.x2)}" y2="${n2(n.y2)}"${st(n)}/>${head}`
      }
      if (n.type === 'arc') {
        const cx = n.x + n.w / 2, cy = n.y + n.h / 2, R = n.w / 2, r = R * n.inner
        const pt = (f, k) => `${n2(cx + k * Math.sin(f * 2 * Math.PI))} ${n2(cy - k * Math.cos(f * 2 * Math.PI))}`, big = n.to - n.from > 0.5 ? 1 : 0
        return `<path d="M${pt(n.from, R)}A${R} ${R} 0 ${big} 1 ${pt(n.to, R)}L${pt(n.to, r)}A${r} ${r} 0 ${big} 0 ${pt(n.from, r)}Z" fill="${n.fill}"/>`
      }
      const x = n.a === 'c' ? n.x + n.w / 2 : n.a === 'r' ? n.x + n.w : n.x
      const base = n.y + n.lh / 2 + n.s * 0.35
      return `<text font-size="${n.s}"${n.b ? ' font-weight="700"' : ''} fill="${n.color}"${n.a !== 'l' ? ` text-anchor="${n.a === 'c' ? 'middle' : 'end'}"` : ''}${n.strike ? ' text-decoration="line-through"' : ''}>${n.lines.map((l, i) => `<tspan x="${n2(x)}" y="${n2(base + i * n.lh)}">${esc(l)}</tspan>`).join('')}</text>`
    }
    // 변경 표시(changes.cjs)는 미리보기에서 켜고 끌 수 있게 묶습니다
    const body = p.nodes.map((n) => (n.change ? `<g class="changed">${shape(n)}</g>` : shape(n))).join('\n')
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${p.w} ${p.h}" width="${p.w}" height="${p.h}" style="white-space:pre" font-family="'Noto Sans KR','Apple SD Gothic Neo',sans-serif"><rect width="${p.w}" height="${p.h}" fill="#FFFFFF"/>\n${body}\n</svg>`
  }

  const api = { build, toSvg, flowEdge, todoRows }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else root.DeckLayout = api
})(typeof globalThis !== 'undefined' ? globalThis : this)

// PLANNING 은 build.cjs 가 이 코드 앞에 붙이는 제품별 설정입니다.
// 한 Figma 파일에 여러 제품이 있어도 섞이지 않게 페이지 표시에 제품 이름을 씁니다.
const PAGE_MARKER = 'planning-deck-page'
const FRAME_KEY = 'planning-deck-frame-key'
const NODE_KEY = 'planning-deck-node-key'
const TARGET_PAGE_NAME = PLANNING.pageName
const FONT_FAMILY = 'Noto Sans KR'
const STAGE_OFFSET = 100000
const FRAME_GAP = 80
const FRAME_COLUMNS = 3
const REVIEW_GAP = 320

figma.showUI(__html__, { width: 380, height: 220 + (PLANNING.changes ? 36 : 0) + (PLANNING.manualView ? 74 : 0) })

figma.ui.onmessage = async (message) => {
  if (message?.type !== 'import-deck' || typeof message.contents !== 'string') return

  try {
    const deck = JSON.parse(message.contents)
    // 변경 표시는 창에서 고를 때만 넣습니다. 빼고 다시 가져오면 있던 표시도 없어집니다
    const versions = message.changes && PLANNING.changes
    if (versions && versions[versions.length - 1].version !== deck.meta.version) {
      throw new Error('deck.json의 버전이 플러그인을 만들 때와 다릅니다. build.cjs를 다시 실행한 뒤 가져와 주세요.')
    }
    const pages = makePages(deck, versions, message.review === true)
    validatePages(pages)
    await ensureFonts(pages)
    await renderPages(pages)

    const overflowCount = pages.reduce((count, page) => count + page.overflow.length, 0)
    const overflowNote = overflowCount
      ? ` · 미리보기 넘침 ${overflowCount}건은 확인이 필요합니다`
      : ''
    const left = PLANNING.manualView && !message.review ? reviewFrames() : []
    const leftNote = left.length
      ? ` · 전에 가져온 검토용 장 ${left.length}개가 남아 있습니다. 고객에게 보이기 전에 지우세요: ${left.join(', ')}`
      : ''
    postStatus(`${pages.length}개 프레임을 가져왔습니다${overflowNote}${leftNote}`, overflowCount || left.length ? 'warning' : 'success')
  } catch (error) {
    postStatus(error instanceof Error ? error.message : String(error), 'error')
  }
}

/** 고객용(manualView)이면 미리보기의 본문과 같은 장만 만듭니다. 검토용 장은 창에서 고를 때만 넣습니다 */
function makePages(source, versions, withReview) {
  const customer = PLANNING.manualView
  const clean = (deck) => (customer ? DeckReader.strip(deck).deck : deck)
  const layout = customer ? { ...PLANNING.layout, manual: true } : PLANNING.layout
  const deck = clean(source)
  if (customer && DeckReader.leftover(deck)) {
    throw new Error('감추지 못한 「개발 전」 표시가 있어 가져오지 않았습니다. check.cjs로 확인해 주세요.')
  }
  const pages = versions
    ? DeckChanges.mark(DeckLayout.build, deck, versions.map((v) => ({ ...v, deck: clean(v.deck) })), PLANNING.shell, layout)
    : DeckLayout.build(deck, PLANNING.shell, layout)
  return customer && !withReview ? pages.filter((page) => !isApart(page)) : pages
}

/** 고객용에서 본문과 나누어 놓을 검토용 장인지 */
function isApart(page) {
  return !!PLANNING.manualView && DeckReader.isReview(page.key)
}

/** 새 프레임을 놓을 자리. 본문은 표지부터 차례로, 검토용 장은 표지 위에 떨어뜨려 놓습니다 */
function placesOf(pages) {
  const at = (index, page) => ({
    x: (index % FRAME_COLUMNS) * (page.w + FRAME_GAP),
    y: Math.floor(index / FRAME_COLUMNS) * (page.h + FRAME_GAP),
  })
  const review = pages.filter(isApart)
  const main = pages.filter((page) => !isApart(page))
  const rows = Math.ceil(review.length / FRAME_COLUMNS)
  const places = new Map(main.map((page, index) => [page, at(index, page)]))
  review.forEach((page, index) => {
    const { x, y } = at(index, page)
    places.set(page, { x, y: y - rows * (page.h + FRAME_GAP) - REVIEW_GAP })
  })
  return places
}

/** 전에 가져와 남아 있는 검토용 장의 이름. 사람이 남긴 의견이 있을 수 있어 지우지 않고 알립니다 */
function reviewFrames() {
  return getTargetPage().children
    .filter((frame) => DeckReader.isReview(frame.getPluginData(FRAME_KEY)))
    .map((frame) => frame.name)
}

function postStatus(message, level) {
  figma.ui.postMessage({ type: 'status', message, level })
}

function validatePages(pages) {
  if (!Array.isArray(pages) || pages.length === 0) {
    throw new Error('layout.js에서 가져올 장을 만들지 못했습니다.')
  }

  const keys = new Set()
  const types = new Set(['rect', 'ellipse', 'line', 'text', 'poly', 'arc'])
  for (const page of pages) {
    if (!page || typeof page.key !== 'string' || !page.key || !Array.isArray(page.nodes)) {
      throw new Error('layout.js 결과에 올바르지 않은 장 정보가 있습니다.')
    }
    if (keys.has(page.key)) throw new Error(`중복된 장 key입니다: ${page.key}`)
    keys.add(page.key)
    for (const node of page.nodes) {
      if (!types.has(node.type)) {
        throw new Error(`지원하지 않는 도형 종류입니다: ${node.type}`)
      }
    }
  }
}

async function ensureFonts(pages) {
  const needsBold = pages.some((page) => page.nodes.some((node) => node.type === 'text' && node.b))
  const available = await figma.listAvailableFontsAsync()
  const styles = new Set(
    available
      .filter((font) => font.fontName.family === FONT_FAMILY)
      .map((font) => font.fontName.style)
  )
  const required = needsBold ? ['Regular', 'Bold'] : ['Regular']
  const missing = required.filter((style) => !styles.has(style))
  if (missing.length) {
    const availableStyles = [...styles].join(', ') || '없음'
    throw new Error(
      `${FONT_FAMILY} 글꼴의 ${missing.join(', ')} 스타일이 필요합니다. 사용 가능한 스타일: ${availableStyles}. 글꼴을 설치한 뒤 다시 실행해 주세요.`
    )
  }

  await Promise.all(required.map((style) => figma.loadFontAsync({ family: FONT_FAMILY, style })))
}

function getTargetPage() {
  let page = figma.root.children.find(
    (candidate) => candidate.getPluginData(PAGE_MARKER) === PLANNING.product
  )
  if (page) return page

  page = figma.createPage()
  const nameTaken = figma.root.children.some(
    (candidate) => candidate !== page && candidate.name === TARGET_PAGE_NAME
  )
  page.name = nameTaken ? `${TARGET_PAGE_NAME} (플러그인)` : TARGET_PAGE_NAME
  page.setPluginData(PAGE_MARKER, PLANNING.product)
  return page
}

async function renderPages(pages) {
  const targetPage = getTargetPage()
  await figma.setCurrentPageAsync(targetPage)

  const existingByKey = new Map()
  for (const child of targetPage.children) {
    const key = child.getPluginData(FRAME_KEY)
    if (!key) continue
    if (existingByKey.has(key)) throw new Error(`같은 key의 프레임이 중복되었습니다: ${key}`)
    if (child.type !== 'FRAME') throw new Error(`key가 지정된 노드가 프레임이 아닙니다: ${key}`)
    existingByKey.set(key, child)
  }

  const places = placesOf(pages)
  const staged = []
  try {
    for (let index = 0; index < pages.length; index += 1) {
      const page = pages[index]
      const stage = figma.createFrame()
      stage.name = `가져오기 중 · ${page.name}`
      stage.x = STAGE_OFFSET + (index % FRAME_COLUMNS) * (page.w + FRAME_GAP)
      stage.y = STAGE_OFFSET + Math.floor(index / FRAME_COLUMNS) * (page.h + FRAME_GAP)
      stage.fills = []
      stage.visible = false
      stage.resize(page.w, page.h)
      const entry = { page, stage, removed: false }
      staged.push(entry)

      for (let nodeIndex = 0; nodeIndex < page.nodes.length; nodeIndex += 1) {
        const created = createNode(page.nodes[nodeIndex], nodeIndex)
        for (const node of Array.isArray(created) ? created : [created]) {
          stage.appendChild(node)
        }
      }
    }

    for (const entry of staged) {
      const { page, stage } = entry
      let frame = existingByKey.get(page.key)
      const isNew = !frame
      if (isNew) {
        frame = figma.createFrame()
        frame.setPluginData(FRAME_KEY, page.key)
        const { x, y } = places.get(page)
        frame.x = x
        frame.y = y
      }

      frame.name = isApart(page) ? `검토용 · ${page.name}` : page.name
      frame.resize(page.w, page.h)
      frame.fills = [solid('#FFFFFF')]
      frame.clipsContent = true

      for (const oldChild of [...frame.children]) oldChild.remove()
      for (const child of [...stage.children]) frame.appendChild(child)
      stage.remove()
      entry.removed = true
    }
  } catch (error) {
    for (const entry of staged) {
      if (!entry.removed) {
        entry.stage.remove()
        entry.removed = true
      }
    }
    throw error
  }
}

function createNode(node, index) {
  const name = node.key || `${node.type} ${index + 1}`
  if (node.type === 'rect') {
    const shape = figma.createRectangle()
    shape.name = name
    shape.resize(node.w, node.h)
    shape.x = node.x
    shape.y = node.y
    shape.cornerRadius = node.r || 0
    applyPaints(shape, node.fill, node.stroke, node.sw, node.dash)
    setNodeKey(shape, node.key)
    return shape
  }

  if (node.type === 'ellipse') {
    const shape = figma.createEllipse()
    shape.name = name
    shape.resize(node.w, node.h)
    shape.x = node.x
    shape.y = node.y
    applyPaints(shape, node.fill, node.stroke, node.sw, node.dash)
    setNodeKey(shape, node.key)
    return shape
  }

  if (node.type === 'text') {
    const text = figma.createText()
    text.name = name
    text.fontName = { family: FONT_FAMILY, style: node.b ? 'Bold' : 'Regular' }
    text.fontSize = node.s
    text.lineHeight = { unit: 'PIXELS', value: node.lh }
    text.textAlignHorizontal =
      node.a === 'c' ? 'CENTER' : node.a === 'r' ? 'RIGHT' : 'LEFT'
    text.textAutoResize = 'NONE'
    text.textDecoration = node.strike ? 'STRIKETHROUGH' : 'NONE'
    text.fills = [solid(node.color)]
    text.characters = node.lines.join('\n')
    text.resize(node.w, Math.max(node.h, 1))
    text.x = node.x
    text.y = node.y
    setNodeKey(text, node.key)
    return text
  }

  if (node.type === 'line') {
    const minX = Math.min(node.x1, node.x2)
    const minY = Math.min(node.y1, node.y2)
    const path = vector(
      `M ${fmt(node.x1 - minX)} ${fmt(node.y1 - minY)} L ${fmt(node.x2 - minX)} ${fmt(node.y2 - minY)}`,
      minX,
      minY,
      undefined,
      node.stroke,
      node.sw,
      node.dash
    )
    path.name = name
    setNodeKey(path, node.key)
    if (node.arrow) {
      const angle = Math.atan2(node.y2 - node.y1, node.x2 - node.x1)
      const point = (delta) => [
        node.x2 - 11 * Math.cos(angle + delta),
        node.y2 - 11 * Math.sin(angle + delta),
      ]
      const points = [[node.x2, node.y2], point(0.42), point(-0.42)]
      const arrowMinX = Math.min(...points.map(([x]) => x))
      const arrowMinY = Math.min(...points.map(([, y]) => y))
      const arrow = vector(
        polygonPath(points.map(([x, y]) => [x - arrowMinX, y - arrowMinY])),
        arrowMinX,
        arrowMinY,
        node.stroke,
        undefined
      )
      arrow.name = `${name} arrow`
      return [path, arrow]
    }
    return path
  }

  if (node.type === 'poly') {
    const minX = Math.min(...node.pts.map((point) => point[0]))
    const minY = Math.min(...node.pts.map((point) => point[1]))
    const points = node.pts.map(([x, y]) => [x - minX, y - minY])
    const shape = vector(polygonPath(points), minX, minY, node.fill, node.stroke, node.sw, node.dash)
    shape.name = name
    setNodeKey(shape, node.key)
    return shape
  }

  if (node.type === 'arc') {
    const shape = vector(arcPath(node), node.x, node.y, node.fill, undefined)
    shape.name = name
    setNodeKey(shape, node.key)
    return shape
  }

  throw new Error(`지원하지 않는 도형 종류입니다: ${node.type}`)
}

function setNodeKey(node, key) {
  if (key) node.setPluginData(NODE_KEY, key)
}

function applyPaints(node, fill, stroke, strokeWeight, dash) {
  node.fills = fill ? [solid(fill)] : []
  node.strokes = stroke ? [solid(stroke)] : []
  if (stroke) {
    node.strokeWeight = strokeWeight || 1
    node.dashPattern = dash ? [5, 4] : []
  }
}

function solid(hex) {
  const value = hex.replace('#', '')
  return {
    type: 'SOLID',
    color: {
      r: parseInt(value.slice(0, 2), 16) / 255,
      g: parseInt(value.slice(2, 4), 16) / 255,
      b: parseInt(value.slice(4, 6), 16) / 255,
    },
  }
}

function polygonPath(points) {
  if (points.length < 3) throw new Error('다각형에는 점이 세 개 이상 필요합니다.')
  const [first, ...rest] = points
  return `M ${fmt(first[0])} ${fmt(first[1])} ${rest
    .map(([x, y]) => `L ${fmt(x)} ${fmt(y)}`)
    .join(' ')} Z`
}

function arcPath(node) {
  const cx = node.w / 2
  const cy = node.h / 2
  const outer = node.w / 2
  const inner = outer * node.inner
  const outerStart = polar(node.from, outer, cx, cy)
  const innerEnd = polar(node.to, inner, cx, cy)
  return `M ${fmt(outerStart[0])} ${fmt(outerStart[1])}${arcCommands(
    node.from,
    node.to,
    outer,
    cx,
    cy
  )} L ${fmt(innerEnd[0])} ${fmt(innerEnd[1])}${arcCommands(
    node.to,
    node.from,
    inner,
    cx,
    cy
  )} Z`
}

function arcCommands(from, to, radius, cx, cy) {
  const radians = (to - from) * Math.PI * 2
  const count = Math.max(1, Math.ceil(Math.abs(radians) / (Math.PI / 2)))
  const step = radians / count
  let result = ''
  for (let i = 0; i < count; i += 1) {
    const start = -Math.PI / 2 + from * Math.PI * 2 + i * step
    const end = start + step
    const factor = (4 / 3) * Math.tan(step / 4)
    const p0 = circlePoint(start, radius, cx, cy)
    const p1 = circlePoint(end, radius, cx, cy)
    const c1 = [
      p0[0] - Math.sin(start) * radius * factor,
      p0[1] + Math.cos(start) * radius * factor,
    ]
    const c2 = [
      p1[0] + Math.sin(end) * radius * factor,
      p1[1] - Math.cos(end) * radius * factor,
    ]
    result += ` C ${fmt(c1[0])} ${fmt(c1[1])} ${fmt(c2[0])} ${fmt(c2[1])} ${fmt(p1[0])} ${fmt(p1[1])}`
  }
  return result
}

function polar(fraction, radius, cx, cy) {
  return circlePoint(-Math.PI / 2 + fraction * Math.PI * 2, radius, cx, cy)
}

function circlePoint(angle, radius, cx, cy) {
  return [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)]
}

function vector(data, x, y, fill, stroke, strokeWeight, dash) {
  const shape = figma.createVector()
  shape.vectorPaths = [{ windingRule: 'NONZERO', data }]
  shape.x = x
  shape.y = y
  shape.fills = fill ? [solid(fill)] : []
  shape.strokes = stroke ? [solid(stroke)] : []
  if (stroke) {
    shape.strokeWeight = strokeWeight || 1
    shape.dashPattern = dash ? [5, 4] : []
  }
  return shape
}

function fmt(value) {
  return String(Math.round(value * 1000) / 1000)
}
