-- 근거 없는 spec_item 목록(evidences가 1건도 없는 항목)
CREATE VIEW v_items_without_evidence AS
SELECT i.* FROM spec_items i
WHERE NOT EXISTS (SELECT 1 FROM evidences e WHERE e.item_code = i.item_code);

-- 검토 완료(review_status='reviewed') spec_item 목록 — 화면→유형→순번 순 정렬
CREATE VIEW v_reviewed_items AS
SELECT i.*
FROM spec_items i
WHERE i.review_status = 'reviewed'
ORDER BY i.screen_id,
         CASE i.item_type
             WHEN 'feature'    THEN 1
             WHEN 'behavior'   THEN 2
             WHEN 'validation' THEN 3
             WHEN 'rule'       THEN 4
             WHEN 'navigation' THEN 5
             WHEN 'api'        THEN 6
             WHEN 'permission' THEN 7
         END,
         i.seq;

-- 화면별 진행 현황 집계 — item_type별 항목 수 + 미완료(open) Task 수
CREATE VIEW v_screen_progress AS
SELECT
    s.screen_id, s.title,
    SUM(CASE WHEN i.item_type='feature'    THEN 1 ELSE 0 END) AS feature_cnt,
    SUM(CASE WHEN i.item_type='behavior'   THEN 1 ELSE 0 END) AS behavior_cnt,
    SUM(CASE WHEN i.item_type='validation' THEN 1 ELSE 0 END) AS validation_cnt,
    SUM(CASE WHEN i.item_type='rule'       THEN 1 ELSE 0 END) AS rule_cnt,
    SUM(CASE WHEN i.item_type='navigation' THEN 1 ELSE 0 END) AS navigation_cnt,
    SUM(CASE WHEN i.item_type='api'        THEN 1 ELSE 0 END) AS api_cnt,
    SUM(CASE WHEN i.item_type='permission' THEN 1 ELSE 0 END) AS permission_cnt,
    (SELECT COUNT(*) FROM tasks t WHERE t.screen_id = s.screen_id AND t.status NOT IN ('backlog','done','cancelled')) AS open_tasks
FROM screens s
LEFT JOIN spec_items i ON i.screen_id = s.screen_id
GROUP BY s.screen_id, s.title;

-- task_links 정합성 검사 뷰 — entity_key가 실제 대상 테이블에 없는 깨진 링크 목록
CREATE VIEW v_task_links_broken AS
SELECT l.* FROM task_links l
WHERE (l.entity_type='spec_item' AND NOT EXISTS (SELECT 1 FROM spec_items WHERE item_code=l.entity_key))
   OR (l.entity_type='screen'    AND NOT EXISTS (SELECT 1 FROM screens WHERE screen_id=l.entity_key));

-- 변경 이력(감사 로그) — 어떤 엔티티의 어떤 필드가 언제/누구에 의해 바뀌었는지 기록
CREATE TABLE change_log (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,     -- PK
    entity_type TEXT NOT NULL,                          -- 'spec_item' | 'evidence' | 'screen' | ...
    entity_key  TEXT NOT NULL,                          -- item_code / evidence id / screen_id 등
    field       TEXT NOT NULL,                          -- 변경된 컬럼명
    old_value   TEXT,                                   -- 변경 전 값. 없으면(신규 생성 등) null
    new_value   TEXT,                                   -- 변경 후 값. 없으면(삭제 등) null
    changed_at  TEXT NOT NULL DEFAULT (datetime('now','localtime')),
    changed_by  TEXT                                    -- 편집 수행자(사람 계정 또는 AI 식별자)
);

-- 스펙 항목의 근거(출처) — spec_item 1건당 여러 건 가능
CREATE TABLE evidences (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,        -- PK
    item_code   TEXT NOT NULL REFERENCES spec_items(item_code) ON DELETE CASCADE,  -- FK → spec_items.item_code
    description TEXT NOT NULL                             -- 근거 설명
);

-- 범용 키-값 메타 저장소(설정값, 마지막 동기화 시각 등 자유롭게 확장)
CREATE TABLE meta (
    key   TEXT PRIMARY KEY,                             -- 메타 키
    value TEXT                                          -- 메타 값
);

-- 화면(Screen) 마스터
CREATE TABLE screens (
    screen_id   TEXT PRIMARY KEY,                       -- PK, 화면 식별자 (일련번호), 예: SCR00001
    title       TEXT NOT NULL,                          -- 화면명  
    description TEXT                                    -- 화면 설명. 없으면 null
);

-- spec_items(item_type='api') 확장 필드 — API 스펙 상세
CREATE TABLE spec_api (
    item_code       TEXT PRIMARY KEY REFERENCES spec_items(item_code) ON DELETE CASCADE,  -- PK, FK → spec_items.item_code
    endpoint        TEXT NOT NULL,                      -- 예: 'POST /api/orders'
    request_fields  TEXT,                               -- 요청 필드 요약(자유 서술). 없으면 null
    response_sample TEXT                                -- 실응답 원문(확보되었으면)
);

-- spec_items(item_type='behavior') 확장 필드 — 사용자 행동/트리거/시스템 반응 상세
CREATE TABLE spec_behavior (
    item_code TEXT PRIMARY KEY REFERENCES spec_items(item_code) ON DELETE CASCADE,  -- PK, FK → spec_items.item_code
    action    TEXT NOT NULL,                            -- 행동 (예: '로그인 버튼을 클릭한다.')
    trigger   TEXT,                                     -- click 등 트리거. 명시되지 않으면 null
    result    TEXT NOT NULL                              -- 시스템 반응
);

-- 화면 단위 상세 스펙 항목 
CREATE TABLE spec_items (
    item_code     TEXT PRIMARY KEY,                     -- PK. '{접두}-{screen_id}-{seq 3자리}' 형식, 예: 'B-일련번호-001'
    screen_id     TEXT NOT NULL REFERENCES screens(screen_id),  -- FK → screens.screen_id
    item_type     TEXT NOT NULL CHECK (item_type IN
                  ('feature','behavior','validation','rule','navigation','api','permission')),  -- 항목 유형. feature (기능), behavior (행동), validation (입력 검증), rule (비지니스규칙 혹은 정책), navigation (화면 이동), api (서버통신 혹은 네이티브 연동), permission (권한)
    seq           INTEGER NOT NULL,                     -- 유형 내 순번(화면 내부 순차 증가)
    title         TEXT NOT NULL,                        -- 행위 중심 한 줄 요약
    description   TEXT NOT NULL,                        -- 상세 서술(사용자 행동 중심, 추측 금지)
    status        TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','deprecated')),  -- 사실 자체의 생애주기
    review_status TEXT NOT NULL DEFAULT 'draft' CHECK (review_status IN ('draft','reviewed')),  -- 사람 검증 여부
    reviewed_by   TEXT,                                 -- 리뷰(확인) 수행자. 미검토면 null
    reviewed_at   TEXT,                                 -- 리뷰 확정 시각. 미검토면 null
    updated_at    TEXT NOT NULL DEFAULT (datetime('now','localtime')),  -- 마지막 수정 시각
    UNIQUE (screen_id, item_type, seq)
);

-- Task 간 선행/후행 의존관계 간선(task_id는 depends_on_task_id가 끝나야 진행 가능)
CREATE TABLE task_dependencies (
    task_id            INTEGER NOT NULL REFERENCES tasks(task_id) ON DELETE CASCADE,             -- FK → tasks.task_id
    depends_on_task_id INTEGER NOT NULL REFERENCES tasks(task_id) ON DELETE CASCADE,             -- FK → tasks.task_id, 선행 Task
    note               TEXT,                            -- 의존관계 메모. 없으면 null
    created_at         TEXT NOT NULL DEFAULT (datetime('now','localtime')),
    PRIMARY KEY (task_id, depends_on_task_id),
    CHECK (task_id != depends_on_task_id)
);

-- Task 필드 변경 이력(감사 로그)
CREATE TABLE task_history (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,       -- PK
    task_id    INTEGER NOT NULL REFERENCES tasks(task_id),  -- FK → tasks.task_id
    changed_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
    field      TEXT NOT NULL,                           -- 변경된 컬럼명
    old_value  TEXT,                                    -- 변경 전 값. 없으면 null
    new_value  TEXT                                     -- 변경 후 값. 없으면 null
);

-- Task와 다른 엔티티(spec_item/screen) 간 다형 연결
CREATE TABLE task_links (
    task_id     INTEGER NOT NULL REFERENCES tasks(task_id) ON DELETE CASCADE,  -- FK → tasks.task_id
    entity_type TEXT NOT NULL CHECK (entity_type IN ('spec_item','screen')),   -- 연결 대상 엔티티 종류
    entity_key  TEXT NOT NULL,                            -- item_code 등 — v_task_links_broken으로 정합성 검사
    note        TEXT,                                     -- 연결 메모. 없으면 null
    PRIMARY KEY (task_id, entity_type, entity_key)
);

-- 작업(Task)
CREATE TABLE "tasks" (
    task_id        INTEGER PRIMARY KEY AUTOINCREMENT,   -- PK
    task_code      TEXT UNIQUE,                         -- UK, 서버가 화면·유형 스코프 내에서 채번. 없으면 null
    title          TEXT NOT NULL,
    task_type      TEXT NOT NULL CHECK (task_type IN
                   ('epic','task','bug')),  -- 작업 유형
    screen_id      TEXT REFERENCES screens(screen_id),  -- FK → screens.screen_id. 공통 Task면 null
    parent_task_id INTEGER REFERENCES tasks(task_id),   -- FK → tasks.task_id(자기참조). Epic→Task 계층. 최상위면 null
    status         TEXT NOT NULL DEFAULT 'todo' CHECK (status IN
                   ('backlog', 'todo','in_progress','in_review','done','blocked','cancelled')),  -- 진행 상태. backlog(아직 일정에 없음), todo(일정이 잡혔고, 시작할 준비됨), in_progress(작업 중), in_review(리뷰 대기 중), done(완료됨), blocked(외부 요인으로 막힘), cancelled(취소됨)
    priority       INTEGER NOT NULL DEFAULT 3,          -- 1~5, 낮을수록 우선순위 높음
    assignee       TEXT,                                -- 담당자. 없으면 null
    description    TEXT,                                -- 상세 설명. 없으면 null
    origin         TEXT NOT NULL DEFAULT 'manual' CHECK (origin IN ('seed','manual')),  -- 생성 경로: 자동생성/수동생성
    created_at     TEXT NOT NULL DEFAULT (datetime('now','localtime')),
    updated_at     TEXT NOT NULL DEFAULT (datetime('now','localtime'))
, message TEXT);  -- 자유 코멘트/메모. 없으면 null

CREATE INDEX ix_change_log_entity   ON change_log (entity_type, entity_key);

CREATE INDEX ix_evidences_item      ON evidences (item_code);

CREATE INDEX ix_spec_items_review   ON spec_items (review_status);

CREATE INDEX ix_spec_items_screen   ON spec_items (screen_id, item_type);

CREATE INDEX ix_task_deps_depends ON task_dependencies (depends_on_task_id);

CREATE INDEX ix_task_links_entity   ON task_links (entity_type, entity_key);

CREATE INDEX ix_tasks_parent ON tasks (parent_task_id);

CREATE INDEX ix_tasks_status ON tasks (status, screen_id);
