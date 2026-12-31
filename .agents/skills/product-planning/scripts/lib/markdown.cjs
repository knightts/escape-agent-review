// deck.json 을 사람이 읽고 리뷰할 마크다운으로 바꿉니다. build.cjs 가 부릅니다.
const { todoRows } = require('./layout.cjs')
const cell = (v) => (Array.isArray(v) ? v.join('<br>') : String(v)).replace(/\|/g, '\\|').replace(/\n+/g, '<br>') || ' '
const table = (head, rows) => [head, head.map(() => '---'), ...rows].map((r) => `| ${r.map(cell).join(' | ')} |`).join('\n')
const KIND = { start: '시작', end: '끝', step: '단계', if: '조건', msg: '안내', state: '상태' }

/** 좌표로 적은 화살표는 양 끝이 닿은 도형을 찾아 잇습니다. 이름으로 적은 화살표의 잘못은 build.cjs 가 알립니다. */
function flowRows(f, bad) {
  const hit = ([x, y]) => f.nodes.find((n) => x >= n.x - 1 && x <= n.x + n.w + 1 && y >= n.y - 1 && y <= n.y + n.h + 1)
  const next = new Map(f.nodes.map((n) => [n.id, []]))
  f.edges.forEach((e, i) => {
    const named = e.from !== undefined || e.to !== undefined
    if (!named && !e.p) return
    const [from, to] = named ? [e.from, e.to].map((id) => f.nodes.find((n) => n.id === id)) : [hit(e.p[0]), hit(e.p[e.p.length - 1])]
    if (named && (!from || !to)) return
    if (!from || !to) return bad.push(`${f.id}: ${i + 1}번째 화살표의 끝이 도형에 닿지 않습니다`)
    next.get(from.id).push(`${e.t ? { Y: '예: ', N: '아니요: ' }[e.t] || e.t + ': ' : ''}${f.nodes.indexOf(to) + 1}번`)
  })
  return f.nodes.map((n, i) => [i + 1, KIND[n.k] || n.k, n.k === 'if' ? n.t.replace(/\n/g, ' ') : n.t, next.get(n.id)])
}

/** 용어집 본문. h 는 제목 단계(#의 수)입니다. */
function glossaryParts(g, h) {
  const H = '#'.repeat(h)
  // 내용이 없는 표는 넣지 않습니다
  const part = (t, rows, body) => (rows.length ? [`${H}${t}`, body()] : [])
  return [
    `상태: **${g.status}**`, g.notes.map((n) => `- ${n}`).join('\n'),
    ...part(' 쓰는 원칙', g.rules, () => g.rules.map(([t, d], i) => `${i + 1}. **${t}**: ${d}`).join('\n')),
    ...part('# 문체 예시', g.style, () => table(['쓰지 않는 표현', '쓰는 표현'], g.style)),
    ...part(' 화면 용어', g.ui, () => table(['이전 문구', '쓰는 문구', '쓰는 곳'], g.ui)),
    ...part('# 통일한 문구', g.unified, () => table(['섞여 있던 문구', '쓰는 문구'], g.unified)),
    ...part('# 구분해서 쓰는 말', g.distinct, () => table(['용어', '뜻'], g.distinct)),
    ...part(' 문서 용어', g.doc, () => table(['쓰는 말', '쓰지 않는 말'], g.doc)),
    ...part(' 리뷰할 것', g.reviews, () => table(['확인할 내용', '제안', '결정'], g.reviews)),
  ].filter(Boolean)
}

/** from: 정본 파일, cmd: 다시 만드는 명령, dir: 기획서 폴더 */
const glossaryMarkdown = (g, { from, cmd, dir }) => [
  '# 문체와 용어 기준',
  `> \`${from}\`의 \`glossary\`에서 자동으로 만든 문서입니다. 직접 고치지 말고 정본을 고친 뒤 \`${cmd}\`를 실행합니다.`,
  `\`${dir}\`의 기획서를 쓰거나 고칠 때 따르는 기준입니다.`,
  ...glossaryParts(g, 2),
].join('\n\n') + '\n'

/** svgOf(name): 장 이름으로 그림 경로를 찾습니다. */
function toMarkdown(deck, svgOf, bad, { from, cmd, linkOf, todoPage }) {
  const out = []
  const add = (...t) => out.push(...t)
  const img = (name) => svgOf(name).map((p) => `![${name}](${p})`).join('\n\n')
  const m = deck.meta, screen = new Map(deck.screens.map((s) => [s[1], s[2]]))
  const policy = new Map(deck.policies.map((p) => [p.id, p.m]))
  const named = (ids, map) => ids.map((id) => `${id} ${map.get(id) || ''}`.trim())

  add(`# ${m.title}`, m.subtitle)
  add(`> \`${from}\`에서 자동으로 만든 문서입니다. 직접 고치지 말고 정본을 고친 뒤 \`${cmd}\`를 실행합니다.${deck.glossary ? ' 문체와 용어는 10장 용어집을 따릅니다.' : ''}`)
  add(table(['버전', '작성일', '작성자', '개요'], [[m.version, m.date, m.author, m.scope]]))

  add('## 1. 버전 관리', table(deck.history.columns.map((c) => c.t), deck.history.rows))

  const todo = (a) => { if (!todoPage && (a || []).length) add('**TODO**', a.map((t) => `- [ ] ${t}`).join('\n')) }

  add('## 2. 메뉴 구조')
  add([`- ${deck.menu.root}`, ...deck.menu.groups.flatMap((g) => [`  - **${g.t}** (${g.note})`, ...g.items.map(([t, id]) => `    - ${t} \`${id}\``)])].join('\n'))
  if (((deck.menu.extra || {}).items || []).length) add(`### ${deck.menu.extra.t}`, deck.menu.extra.items.map(([t, id]) => `- ${t} \`${id}\``).join('\n'))

  add('## 3. 화면 목록', `전체 ${deck.screens.length}개`)
  add(table(['대메뉴', '화면 ID', '화면 이름', '설명', '연관 화면', '상태'], deck.screens))

  add('## 4. 주요 프로세스')
  for (const f of deck.flows) {
    add(`### ${f.id} ${f.title}`, `- 화면: ${f.screens}\n- 관련 정책: ${named(f.policies, policy).join(', ')}`)
    add(img(`주요 프로세스 ${f.id}`), table(['번호', '종류', '내용', '다음'], flowRows(f, bad)))
    todo(f.todo)
  }

  add('## 5. 정책 리스트', table(['대구분', '정책 ID', '중구분', '내용', '상태'], deck.policies.map((p) => [p.g, p.id, p.m, p.d, p.s])))
  todo(deck.policies.flatMap((p) => (p.todo || []).map((t) => `${p.id} ${p.m}: ${t}`)))

  const pm = deck.permissions
  add('## 6. 권한 정의', 'O 가능, X 불가, △ 조건부, - 해당 없음')
  add(table(['대분류', '중분류', '역할', ...pm.acts, '비고'], pm.rows.flatMap((r) => r.v.map((v, i) => [r.g, r.m, pm.roles[i], ...v, i === (r.ni || 0) ? r.n : '']))))

  add('## 7. 필수값 정의')
  for (const [t, rows] of [['필수 입력 항목', deck.validations.required], ['유효성 확인', deck.validations.check]])
    add(`### ${t}`, table(['번호', '상황', '안내 문구', '처리 결과', '화면'], rows.map((r, i) => [i + 1, r.s, r.m, r.r, r.at])))

  add('## 8. 화면설계서', '그림의 빨간 번호와 설명 표의 번호는 하나씩 짝을 이룹니다.')
  for (const s of deck.specs) {
    const frameOf = new Map(s.frames.flatMap((f) => f.els.filter((e) => e.n).map((e) => [e.n, f.title])))
    const many = s.frames.length > 1
    add(`### ${s.id} ${s.title} · ${s.page}`)
    add([`- 목적: ${s.purpose}`, `- 메뉴 경로: ${s.menu}`, `- 주소: \`${s.path}\``, `- 권한: ${s.role}`, ...(s.source ? [`- 상세 문서: [\`${s.source}\`](${linkOf(s.source)})`] : [])].join('\n'))
    add(img(`${s.id} ${s.title} · ${s.page}`))
    add(table(['번호', ...(many ? ['화면 상태'] : []), '요소', '설명', '조건', '정책', '이동'],
      s.notes.map((n) => [n.no, ...(many ? [frameOf.get(n.no) || ''] : []), n.t, n.d, n.w || '', named(n.p || [], policy), named(n.to || [], screen)])))
    if (s.checks.length) add('**확인 사항**', s.checks.map((c) => `- ${c}`).join('\n'))
    todo(s.todo)
    add(`**연관 API**: ${s.apis.join(', ') || '없음'}`)
  }

  add('## 9. 확인 질문', '답이 정해지면 이 표에서 지우고 본문에 반영합니다.')
  add(table(['번호', '질문', '내용', '답할 사람'], deck.questions.map((q, i) => [i + 1, q.q, q.d, q.who])))
  const todos = todoPage ? todoRows(deck) : []
  if (todos.length) add('### 할 일', '정했지만 아직 만들지 않은 것입니다. 마치면 지웁니다.', table(['번호', '위치', '할 일'], todos))
  if (deck.glossary) add('## 10. 용어집', '같은 내용을 [`glossary.md`](./glossary.md)로도 만듭니다.', ...glossaryParts(deck.glossary, 3))
  return out.filter(Boolean).join('\n\n') + '\n'
}

module.exports = { toMarkdown, glossaryMarkdown }
