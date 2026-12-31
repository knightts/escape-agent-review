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
