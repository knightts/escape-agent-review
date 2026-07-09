# Dashboard

- 화면 이름: Dashboard
- 목적: 스펙 검토(Review)·근거(Evidence) 커버리지와 Task 진행 현황을 한눈에 확인하고, QA 경고를 점검한다.
- 사용자: 바이브 코더

## 1. Layout
- ./common.md
- 1.1. 사이드 메뉴, 상세 정보 영역

## 2. 주요 기능
- KPI 카드로 Review Coverage / Evidence Coverage / Task 진행률 / 화면 수 / QA 경고 건수 요약 조회
- Task 상태별 분포 도넛 차트(할일/진행중/리뷰/완료/막힘/취소) 
- 스펙 항목유형별 Review Coverage 바 차트
- 화면별 진행 현황 표(미검토 많은 순 정렬) — 행 클릭 시 화면 관리로 이동
- 알림(QA 점검) 슬라이드오버: 근거 없는 스펙 항목 수, 깨진 Task 링크 수, 미검토 스펙 항목 수 확인 및 바로가기

## 3. 화면 구성
### 3.1. 헤더
- 페이지 제목: "Dashboard"
- 우측 알림 아이콘(벨) — QA 경고(근거 없음 + 링크 깨짐)가 1건 이상이면 빨간 점(chip) 표시, 클릭 시 알림 슬라이드오버 오픈

### 3.2. KPI 섹션
- Review Coverage: 검토 완료 항목/전체 항목 비율 — 클릭 시 `/spec-item?review_status=draft`로 이동
- Evidence Coverage: 근거 보유 항목/전체 항목 비율 — 클릭 시 `/spec-item`으로 이동
- Task 진행률: done/total 비율 — 클릭 시 `/task`로 이동
- 화면: 등록된 화면 수, 오픈 Task 건수 — 클릭 시 `/screen`으로 이동
- QA 경고: 근거 없음 + 링크 깨짐 합계, 1건 이상이면 강조색(error) — 클릭 시 알림 슬라이드오버 오픈

### 3.3. 차트 섹션
- Task 상태 분포: 도넛 차트 + 범례(상태명/건수/비율)
- 항목유형별 Review Coverage: 스펙 항목유형(Feature/Behavior/Validation/Rule/Navigation/API/Permission)별 진행바

### 3.4. 화면별 진행 현황 표
- 컬럼: 화면 ID, 화면명, 항목 수, Review Coverage, Evidence Coverage, 오픈 Task
- 미검토(전체 - 검토완료) 많은 순 정렬
- 행 클릭 시 `/screen?selected={screen_id}`로 이동

### 3.5. 알림(QA 점검) 슬라이드오버
- 근거 없는 스펙 항목 건수 (0이어야 정상)
- 깨진 Task 링크 건수 (0이어야 정상)
- 미검토 스펙 항목 건수 + "검토하러 가기" 액션(`/spec-item?review_status=draft`)

## 4. 화면 상호작용
- KPI 카드/화면별 진행 표 행 클릭 시 관련 관리 화면으로 이동(딥링크에 필터 쿼리 포함)
- 알림 아이콘 클릭 시 슬라이드오버가 열리며, 오픈 시점에 최신 데이터를 다시 조회
- 차트/표는 서버에서 집계된 데이터를 그대로 표시(클라이언트 재계산 없음)
