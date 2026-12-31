// 미리보기(preview.html)를 만듭니다. 파일 하나로 열리도록 스타일과 스크립트를 안에 넣고, 바깥 파일은 쓰지 않습니다.
const CSS = `
body{margin:0;padding-left:356px;background:#d6d6d6;color:#1a1a1a;font-family:'Noto Sans KR','Apple SD Gothic Neo','Malgun Gothic',sans-serif}
#toc{position:fixed;z-index:1;top:16px;bottom:16px;left:16px;width:340px;box-sizing:border-box;display:flex;flex-direction:column;background:#fff;border:1px solid #b8b8b8;border-radius:8px;box-shadow:0 2px 10px #0003;font-size:13px;overflow:hidden}
#toc header{display:flex;align-items:center;justify-content:space-between;padding:8px 8px 8px 16px;border-bottom:1px solid #dcdcdc}
#toc button{min-width:32px;height:32px;padding:0 10px;border:1px solid #b8b8b8;border-radius:6px;background:#fff;color:inherit;font:inherit;cursor:pointer}
#toc button:hover,#toc a:hover{background:#f0f0f0}
#toc nav{position:relative;flex:1;overflow-y:auto;overscroll-behavior:contain;padding:8px}
#toc a{display:flex;gap:8px;padding:5px 8px;border-left:3px solid transparent;border-radius:4px;color:#444;text-decoration:none;line-height:1.5}
#toc a[aria-current]{background:#e8f0fe;border-left-color:#1a56db;color:#1a56db;font-weight:700}
.toc-off{padding-left:56px}
.toc-off #toc{bottom:auto;left:8px;width:auto}
.toc-off #toc header{padding:4px;border:0}
.toc-off #toc strong,.toc-off #toc nav{display:none}
section{max-width:1920px;margin:28px auto;padding:0 24px;scroll-margin-top:16px}
section:last-of-type{min-height:calc(100vh - 16px);margin-bottom:0}
h2{font-size:15px;margin:0 0 8px}
svg{width:100%;height:auto;display:block;box-shadow:0 1px 6px #0003}
@media(max-width:900px){body{padding-left:56px}#toc{max-width:calc(100vw - 32px)}section{padding:0 12px 0 4px}}
@media print{@page{size:1920px 1080px;margin:0}body,.toc-off{padding:0}#toc,h2{display:none}section,section:last-of-type{min-height:0;margin:0;padding:0;break-after:page}svg{box-shadow:none}}`

/** 브라우저에서 실행됩니다. 글자로 바꿔 넣으므로 바깥의 변수를 쓰지 않습니다 */
function client() {
  const body = document.body, toc = document.getElementById('toc'), list = toc.querySelector('nav'), button = toc.querySelector('button')
  const links = [...list.querySelectorAll('a')], sections = [...document.querySelectorAll('section')]
  const narrow = matchMedia('(max-width:900px)')
  let now = -1, waiting = false

  // 화면 위쪽의 기준선을 지난 마지막 장이 지금 보는 장입니다. 장이 작으면 기준선을 올려 다음 장이 잡히지 않게 합니다
  const find = () => {
    let hit = Math.max(0, sections.findIndex((s) => !s.hidden))
    sections.forEach((s, i) => {
      if (s.hidden) return
      const before = (sections.slice(0, i).reverse().find((x) => !x.hidden) || s).querySelector('svg').getBoundingClientRect().height
      if (s.getBoundingClientRect().top <= 17 + Math.min(innerHeight * 0.35, before * 0.5)) hit = i
    })
    return hit
  }
  // 창은 움직이지 않고 목차 안에서만 스크롤합니다
  const reveal = () => {
    const a = links[now], top = a.offsetTop, bottom = top + a.offsetHeight
    if (top < list.scrollTop + 8 || bottom > list.scrollTop + list.clientHeight - 8) list.scrollTop = top - (list.clientHeight - a.offsetHeight) / 2
  }
  const spy = () => {
    waiting = false
    const i = find()
    if (i === now) return
    if (links[now]) links[now].removeAttribute('aria-current')
    now = i
    links[now].setAttribute('aria-current', 'true')
    reveal()
  }
  const later = () => { if (!waiting) { waiting = true; requestAnimationFrame(spy) } }
  // 열고 숨기면 장의 크기가 바뀌므로, 보던 장의 같은 자리로 맞춥니다
  const show = (on) => {
    const s = sections[Math.max(0, now)], r = s.getBoundingClientRect(), part = r.top < 0 ? r.top / r.height : null
    body.classList.toggle('toc-off', !on)
    button.textContent = on ? '숨기기' : '☰'
    button.setAttribute('aria-expanded', String(on))
    button.setAttribute('aria-label', on ? '목차 숨기기' : '목차 열기')
    button.title = on ? '목차 숨기기' : '목차 열기'
    const q = s.getBoundingClientRect()
    if (scrollY > 0) scrollBy(0, q.top - (part === null ? r.top : part * q.height))
    if (on && now >= 0) reveal()
    later()
  }
  button.addEventListener('click', () => show(body.classList.contains('toc-off')))
  // 좁은 화면에서는 목차가 설계서 위에 열리므로, 장을 고르면 숨깁니다
  list.addEventListener('click', (e) => { if (narrow.matches && e.target.closest('a')) show(false) })
  addEventListener('scroll', later, { passive: true })
  addEventListener('resize', later)
  if (narrow.matches) show(false)
  spy()
}

const badge = (v) => `<span class="ver" style="background:${v.color};color:${v.ink}">${v.tag}</span>`
const CHANGES_CSS = `
#toc label.changes{display:flex;gap:6px;align-items:center;padding:8px 16px;border-bottom:1px solid #dcdcdc;cursor:pointer}
.toc-off #toc label.changes,.changes-off .changed,.changes-off .ver{display:none}
.ver{padding:0 6px;border-radius:3px;font-size:11px;font-weight:700;white-space:nowrap}h4 .ver,li .ver{margin-left:6px}
#toc a .ver{margin-left:auto;align-self:center}`
/** 브라우저에서 실행됩니다. 새로 고침 때 브라우저가 체크 상태를 되살려도 표시와 맞춥니다 */
function changesClient() {
  const box = document.querySelector('#toc .changes input'), apply = () => document.body.classList.toggle('changes-off', !box.checked)
  box.addEventListener('change', apply)
  addEventListener('pageshow', apply)
}

/** 목차에 표시할 이름. 여러 장으로 나뉘면 이어진 장에 (2) 가 붙으므로 첫 장에도 (1) 을 붙입니다 */
const tocName = (s, pages) => (pages.some((p) => p.key === `${s.key}/2`) ? `${s.name} (1)` : s.name)

/** @param pages [{ no, key, name, svg, vers }]. vers 는 본문과 「더보기」에 표시한 버전(오래된 버전부터)이며, 목차에는 마지막 것만 표시합니다 @param changes 변경 표시를 켜고 끄는 칸을 넣을지. 처음에는 켜져 있습니다 */
const toPreview = (title, pages, esc, changes) => `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(title)} 미리보기</title>
<style>${CSS}${changes ? CHANGES_CSS : ''}
</style></head><body>
<aside id="toc"><header><strong>목차</strong><button type="button" aria-controls="toc-list" aria-expanded="true" aria-label="목차 숨기기" title="목차 숨기기">숨기기</button></header>${changes ? '\n<label class="changes"><input type="checkbox" checked>변경 표시</label>' : ''}
<nav id="toc-list" aria-label="목차">${pages.map((s) => `<a href="#p${s.no}"><span>${s.no}</span><span>${esc(tocName(s, pages))}</span>${changes && s.vers.length ? `${badge(s.vers[s.vers.length - 1])}` : ''}</a>`).join('\n')}</nav></aside>
${pages.map((s) => `<section id="p${s.no}"><h2>${s.no} ${esc(s.name)}</h2>${s.svg}</section>`).join('\n')}
<script>(${client})()</script>${changes ? `<script>(${changesClient})()</script>` : ''}</body></html>`

module.exports = { toPreview, badge }
