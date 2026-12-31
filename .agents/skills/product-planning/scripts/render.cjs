// 실행: node <스킬 폴더>/scripts/render.cjs [--config <파일>] <결과.png> <화면 ID 나 장 이름 ...>
// 이름에 그 글이 든 장을 모아 이미지 한 장으로 만듭니다. Chrome, Edge, Chromium 을 화면 없이 실행합니다.
const fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process'), { pathToFileURL } = require('url')
const { load, takeConfigArg, readJson } = require('./lib/config.cjs')

const { file, rest: [out, ...keys] } = takeConfigArg(process.argv.slice(2))
if (!out || !keys.length) { console.error('사용법: render.cjs [--config <파일>] <결과.png> <화면 ID 나 장 이름 ...>'); process.exit(2) }
const cfg = load(file), index = path.join(cfg.out, 'svg/index.json')
if (!fs.existsSync(index)) { console.error('그림이 없습니다. build.cjs 를 먼저 실행하세요.'); process.exit(1) }
// 맥에서 입력한 한글은 자모가 나뉘어 올 수 있어 한 형태로 맞춥니다
const same = (t) => t.normalize('NFC')
const pages = readJson(index).filter((p) => keys.some((k) => same(p.name).includes(same(k))))
if (!pages.length) { console.error('맞는 장이 없습니다: ' + keys.join(', ')); process.exit(1) }
const MAX = 6
if (pages.length > MAX) console.log(`${pages.length}장 가운데 앞의 ${MAX}장만 만듭니다. 나머지는 이름을 더 자세히 적어 다시 실행하세요.\n` + pages.slice(MAX).map((p) => '- ' + p.name).join('\n'))
const use = pages.slice(0, MAX)

const env = process.env, win = [env['ProgramFiles(x86)'], env.ProgramFiles, env.LOCALAPPDATA].filter(Boolean)
const mac = ['/Applications', path.join(os.homedir(), 'Applications')]
const browser = [env.BROWSER_PATH,
  ...win.flatMap((p) => [path.join(p, 'Microsoft/Edge/Application/msedge.exe'), path.join(p, 'Google/Chrome/Application/chrome.exe')]),
  ...mac.flatMap((p) => ['Google Chrome', 'Microsoft Edge', 'Chromium'].map((n) => path.join(p, `${n}.app/Contents/MacOS/${n}`))),
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/microsoft-edge'].find((p) => p && fs.existsSync(p))
if (!browser) { console.error('Chrome 이나 Edge 를 찾지 못했습니다. 환경 변수 BROWSER_PATH 에 실행 파일 위치를 넣거나, preview.html 을 브라우저로 직접 여세요.'); process.exit(1) }

// 장이 하나면 크게, 여럿이면 두 열로 놓습니다
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'deck-')), one = use.length === 1, w = one ? 1920 : 1200, h = (w * 9) / 16
const html = path.join(tmp, 'a.html'), png = path.resolve(out)
fs.writeFileSync(html, `<meta charset=utf-8><body style="margin:0;background:#888;font-size:0">${use.map((p) => `<img src="${pathToFileURL(path.join(cfg.out, p.file))}" width=${w} style="outline:1px solid #000">`).join('')}`)
fs.rmSync(png, { force: true }); fs.mkdirSync(path.dirname(png), { recursive: true })
spawnSync(browser, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--allow-file-access-from-files', `--user-data-dir=${path.join(tmp, 'p')}`, `--window-size=${one ? w : w * 2},${h * Math.ceil(use.length / (one ? 1 : 2))}`, `--screenshot=${png}`, pathToFileURL(html).href], { stdio: 'ignore', timeout: 60000 })
try { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }) } catch {}
if (!fs.existsSync(png)) { console.error('이미지를 만들지 못했습니다. preview.html 을 브라우저로 직접 여세요.'); process.exit(1) }
console.log(png + '\n' + use.map((p) => '- ' + p.name).join('\n'))
