// 실행(제품 저장소 루트): node <스킬 폴더>/scripts/init.cjs --product "제품 이름" [--dir planning] [--ui <화면 소스 폴더> ...]
// 설정 파일과 빈 deck.json 을 만듭니다. 이미 있는 파일은 덮어쓰지 않습니다.
const fs = require('fs'), path = require('path')
const { NAME, readText, slash, stop } = require('./lib/config.cjs')

const opt = { dir: 'planning', ui: [] }, argv = process.argv.slice(2)
for (let i = 0; i < argv.length; i += 2) {
  const k = argv[i].replace(/^--/, ''), v = argv[i + 1]
  if (!['product', 'dir', 'ui'].includes(k) || !argv[i].startsWith('--') || !v) stop('사용법: init.cjs --product "제품 이름" [--dir planning] [--ui <화면 소스 폴더> ...]')
  if (k === 'ui') opt.ui.push(v); else opt[k] = v
}
if (!opt.product || !opt.product.trim()) stop('--product 에 제품 이름을 적으세요')
const root = process.cwd(), dir = path.resolve(root, opt.dir), config = path.join(dir, NAME), deck = path.join(dir, 'deck.json')
for (const f of [config, deck]) if (fs.existsSync(f)) stop(`이미 있습니다: ${slash(path.relative(root, f))}`)
const ui = opt.ui.map((p) => { const f = path.resolve(root, p); if (!fs.existsSync(f)) stop(`화면 소스 폴더가 없습니다: ${p}`); return slash(path.relative(root, f)) || '.' })

const product = opt.product.trim(), d = new Date(), today = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-')
fs.mkdirSync(dir, { recursive: true })
fs.writeFileSync(config, JSON.stringify({
  product, root: slash(path.relative(dir, root)) || '.',
  docs: { deck: 'deck.json', out: '.' },
  screenId: { pattern: '^SCR-\\d{2}-\\d{3}$', groups: { '00': '공통' } },
  shell: { logo: product, tabs: [] },
  ...(ui.length ? { source: { ui } } : {}),
  check: { bannedWords: [], otherProducts: [] },
}, null, 2) + '\n')
const safe = JSON.stringify(product).slice(1, -1)
fs.writeFileSync(deck, readText(path.join(__dirname, '../assets/deck.template.json')).replace(/\{\{product\}\}/g, () => safe).replace(/\{\{date\}\}/g, today))
console.log([config, deck].map((f) => '만듦: ' + slash(path.relative(root, f))).join('\n'))
