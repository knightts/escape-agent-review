// 실행: node <스킬 폴더>/scripts/link-claude.cjs [--check]
// Claude Code 는 .claude/skills 만 읽으므로, 본체(.agents/skills)를 가리키는 안내 파일을 만듭니다.
// 심볼릭 링크는 윈도우에서 권한이 필요하고 저장소에서 받을 때 깨질 수 있어 쓰지 않습니다.
// SKILL.md 의 name 이나 description 을 바꾸면 다시 실행합니다. --check 는 어긋났는지만 봅니다.
const fs = require('fs'), path = require('path')
const { readText, slash } = require('./lib/config.cjs')

const skill = path.resolve(__dirname, '..'), root = path.resolve(skill, '../../..')
if (slash(path.relative(root, path.dirname(skill))) !== '.agents/skills') { console.error('이 스킬이 <저장소>/.agents/skills 아래에 있을 때만 씁니다: ' + skill); process.exit(2) }
const head = /^---\n[\s\S]*?\n---\n/.exec(readText(path.join(skill, 'SKILL.md')))
if (!head) { console.error('SKILL.md 의 머리말을 찾지 못했습니다'); process.exit(1) }
const id = path.basename(skill), file = path.join(root, '.claude/skills', id, 'SKILL.md'), real = `.agents/skills/${id}`
const body = `${head[0]}
<!-- 자동으로 만든 파일입니다. 고치지 말고 ${real}/SKILL.md 를 고친 뒤 node ${real}/scripts/link-claude.cjs 를 실행하세요. -->

이 스킬의 본체는 저장소 루트의 \`${real}\` 폴더에 있습니다.

1. 저장소 루트의 \`${real}/SKILL.md\`를 끝까지 읽고 그대로 따릅니다.
2. 본체가 말하는 \`references/\`, \`scripts/\`, \`assets/\`와 「스킬 폴더」는 이 폴더가 아니라 \`${real}\`입니다.
`
const now = fs.existsSync(file) ? readText(file) : null
if (process.argv.includes('--check')) {
  if (now === body) console.log('연결이 맞습니다: ' + slash(path.relative(root, file)))
  else { console.error('연결이 없거나 본체와 다릅니다. link-claude.cjs 를 다시 실행하세요.'); process.exitCode = 1 }
} else {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, body)
  console.log('연결했습니다: ' + slash(path.relative(root, file)))
}
