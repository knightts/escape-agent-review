# Figma로 가져오기

`build.cjs`나 `check.cjs`를 실행하면 `docs.out` 아래에 `figma-plugin/`이 만들어집니다. 사람이 Figma 데스크톱 앱에서 실행합니다(윈도우와 맥에서 같음).

1. **Plugins > Development > Import plugin from manifest…** 를 선택합니다.
2. `figma-plugin/manifest.json`을 선택합니다.
3. **Plugins > Development**에서 제품 이름이 든 플러그인을 실행합니다.
4. 변경 표시가 필요하면 「변경 표시 포함」을 먼저 고릅니다. 처음에는 꺼져 있고, `changes.versions`를 설정한 제품에만 나옵니다.
5. 고객용(`figma.manualView`)이고 인터뷰에 쓸 검토용 장이 필요하면 「검토용 장 포함」을 고릅니다. 처음에는 꺼져 있습니다. 검토용 장은 표지 위에 떨어져 놓이고 이름이 「검토용 · 」으로 시작합니다.
6. 플러그인 창에서 `deck.json`을 선택합니다.

- Noto Sans KR의 Regular와 Bold가 필요합니다. 없으면 아무것도 바꾸지 않고 알립니다.
- 다시 실행하면 같은 장은 프레임을 유지하고 안의 도형과 글만 갱신합니다. 기획서에서 뺀 장의 프레임은 지우지 않습니다.
- `planning.config.json`의 화면 틀을 바꾸면 `build.cjs`를 다시 실행한 뒤 플러그인을 실행합니다. 화면 틀은 플러그인 코드에 들어 있습니다.
- 변경 표시를 빼고 다시 가져오면 앞서 넣은 표시도 없어집니다. 표시의 레이어 이름은 `change/<버전>/…`입니다.
- 변경 표시를 넣으려면 `deck.json`의 버전이 플러그인을 만들 때와 같아야 합니다. 다르면 `build.cjs`를 다시 실행합니다. 이전 정본의 내용이 플러그인 코드에 들어 있으므로 `figma-plugin/` 폴더를 고객에게 보내지 않습니다.
- `figma.manualView`를 켜면 `preview.html`의 본문만 들어갑니다. 전에 가져온 검토용 장은 지우지 않고 이름을 알려 주므로, 고객에게 보이기 전에 사람이 지웁니다. Figma의 버전 기록에는 이전 내용이 남을 수 있어, 고객에게 줄 파일은 새로 만드는 편이 안전합니다.
- 플러그인은 외부와 통신하지 않습니다.
- Figma가 ID가 없다고 거부하면, Figma에서 새 플러그인을 만들어 받은 ID를 `figma.pluginId`에 적습니다.
