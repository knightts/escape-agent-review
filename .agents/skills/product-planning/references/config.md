# planning.config.json

필수는 `product` 하나입니다. 위치는 「/」로 구분한 **상대 경로**로만 적습니다. 그래야 윈도우와 맥에서 같은 파일을 쓸 수 있습니다.

```json
{
  "product": "책방 예약",
  "root": "..",
  "docs": { "deck": "deck.json", "out": ".", "details": "screens" },
  "screenId": { "pattern": "^SCR-\\d{2}-\\d{3}$", "groups": { "00": "공통", "01": "예약" } },
  "shell": { "logo": "책방 예약", "tabs": ["예약", "책", "손님"], "title": "매장 이름" },
  "source": { "ui": ["web/src"], "server": ["api/src"], "apiMap": "api/docs/api-map.tsv" },
  "figma": { "pluginName": "책방 예약 화면설계서 가져오기", "pageName": "책방 예약 화면설계서" },
  "check": { "bannedWords": ["손님분"], "otherProducts": [] }
}
```

| 설정 | 뜻 | 생략하면 |
| --- | --- | --- |
| `product` | 제품 이름 | 필수 |
| `root` | 저장소 루트. 설정 파일이 있는 폴더 기준 | 설정 파일이 있는 폴더 |
| `docs.deck`, `docs.out` | 정본 파일, 결과물을 만들 폴더. 설정 파일 기준 | `deck.json`, 같은 폴더 |
| `docs.details` | `<화면 ID>.md`를 둘 폴더. 설정 파일 기준 | 상세 문서를 쓰지 않음 |
| `docs.detailsMode` | `manual`은 상세 문서를 사람이 씀. `generate`는 `deck.json`의 `screenDocs`가 있는 화면의 상세 문서를 만듦. 표시가 없는(사람이 쓴) 파일은 덮어쓰지 않음 | `manual` |
| `docs.sections` | 만들 절과 순서: `info`, `purpose`, `entry`, `layout`, `flow`, `states`, `api`, `memo` | 전부 |
| `docs.manualPreview` | `true`면 `preview.html`을 매뉴얼 보기로 만듦. 화면 장의 작성자, 주소, 이동, 정책 번호, 확인 사항, 연관 API와 모든 장의 「개발 전(지금은 …).」 문장은 장 오른쪽 위 「더보기」에 둠. 확인 질문과 용어집의 원칙·문서 용어 장은 목차의 「검토용 장 보기」를 켜야 나오고, 표지 앞에 따로 모음. `svg/`, `deck.md`에는 모두 그대로 있고, Figma는 `figma.manualView`로 고름 | `false` |
| `docs.flowPoliciesInMore` | `true`면 주요 프로세스 장 아래의 「관련 정책」을 `preview.html`의 「더보기」로 옮기고 정책 내용까지 표시함. 그 자리는 `svg/`와 Figma에도 빈 글로 남아 다른 내용을 넣을 수 있음. `deck.md`에는 그대로 있음. `manualPreview`와 함께 쓸 수 있음 | `false` |
| `docs.todoPage` | `true`면 화면, 흐름, 정책의 `todo`를 「할 일」 장 하나에 모으고, 「더보기」와 `deck.md`의 각 자리에서는 뺌. 검토용 장이라 매뉴얼 보기에서는 확인 질문과 함께 표지 앞에 나옴. 할 일이 없으면 장을 만들지 않음 | `false` |
| `screenId.pattern` | 화면 ID 규칙(정규식) | `SCR-00-000` 모양 |
| `screenId.groups` | 화면 ID 앞 번호와 대메뉴의 짝. 새 ID를 지을 때 사람이 봄 | 없음 |
| `shell.logo` | 화면 위쪽 어두운 띠의 이름 | 제품 이름 |
| `shell.tabs`, `shell.title` | 여러 화면이 함께 쓰는 보기 탭, 탭 위의 제목 | 탭 없음, 화면 이름 |
| `shell.navBack`, `navTitle`, `navSubtitle` | 왼쪽 설정 메뉴 위의 글 | 그리지 않음 |
| `source.ui` | 화면 코드 폴더. `root` 기준 | 화면 문구 대조를 건너뜀 |
| `source.uiExtensions` | 대조할 파일 종류 | 자주 쓰는 웹·모바일 소스 |
| `source.server` | 서버 코드 폴더. 사실을 확인할 때 봄 | 없음 |
| `source.apiMap` | 첫 열이 API ID인 탭 구분 파일 | API ID를 검사하지 않음 |
| `figma.pluginName`, `pageName` | 플러그인과 Figma 페이지의 이름 | 제품 이름으로 만듦 |
| `figma.manualView` | `true`면 Figma에 `preview.html`의 본문만 넣음. 「더보기」의 내용은 빠지고, 검토용 장은 플러그인 창에서 「검토용 장 포함」을 골라야 들어감. `docs.manualPreview`가 `true`여야 함 | `false` |
| `figma.pluginId` | Figma가 발급한 플러그인 ID | 넣지 않음 |
| `changes.versions` | 변경 표시를 넣을 버전의 목록. 오래된 버전부터 적고 마지막은 `deck.json`의 `meta.version`과 같아야 함. 아래 「변경 표시」 참고 | 표시하지 않음 |
| `check.bannedWords` | 이 제품에서 쓰지 않을 표현 | 기본 목록만 |
| `check.otherProducts` | 남아 있으면 안 되는 다른 제품의 이름 | 검사하지 않음 |

## 변경 표시

```json
"changes": {
  "versions": [
    { "version": "0.2", "base": "backup/deck-0.1.json", "color": "#FFB700" },
    { "version": "0.3", "base": "backup/deck-0.2.json", "color": "#15803D" }
  ]
}
```

- `base`는 그 버전으로 **고치기 직전의** `deck.json`입니다. 설정 파일 기준의 상대 경로로 적습니다.
- `color`는 `#RRGGBB`이며, 적지 않으면 순서대로 정해진 색을 씁니다. 글자색은 자동으로 고릅니다.
- 미리보기에는 켜진 채로 들어가고 목차의 「변경 표시」로 끕니다. 목차에는 본문이나 「더보기」에 표시가 있는 장만, 마지막으로 바뀐 버전이 나옵니다. Figma에는 플러그인 창에서 「변경 표시 포함」을 골라야 들어갑니다.
- 이전 정본이 없거나 마지막 버전이 다르면 「고칠 것」으로 알리고 표시하지 않습니다.

## 폴더

`docs.out`을 `docs.deck`과 다른 폴더로 두면 사람이 고치는 파일과 만들어진 파일을 나눌 수 있습니다. `preview.html`은 파일 하나로 열리며, 목차는 만들 때 장 이름으로 자동으로 채워집니다. `docs.out`의 `svg` 폴더는 만들 때마다 지우고 다시 만듭니다.
