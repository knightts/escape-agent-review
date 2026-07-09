# Type

## Entity

```typescript
/**
 * 화면(Screen) 마스터
 *
 */
export interface ScreenEntity {
  /**
   * PK, 화면 식별자 (일련번호), 예: SCR00001
   */
  screen_id: string;
  /**
   * 화면명
   */
  title: string;
  /**
   * 화면 설명. 없으면 null
   */
  description: string | null;
}

/**
 * 화면 상세 스펙 유형
 *
 * @remarks
 * - feature: 기능
 * - behavior: 행동
 * - validation: 입력 검증
 * - rule: 비지니스규칙 혹은 정책
 * - navigation: 화면 이동
 * - api: 서버통신 혹은 네이티브 연동
 * - permission: 권한
 */
export type SpecItemType =
  | "feature"
  | "behavior"
  | "validation"
  | "rule"
  | "navigation"
  | "api"
  | "permission";

/**
 * 화면 단위 상세 스펙 항목
 */
export interface SpecItemEntity {
  /**
   * PK.
   * @remarks
   * '{접두}-{screen_id}-{seq 3자리}' 형식, 예: 'B-일련번호-001'
   */
  item_code: string;
  /** FK → `screens.screen_id` */
  screen_id: string;
  /**
   * 항목 유형
   * @remarks
   * - feature: 기능
   * - behavior: 행동
   * - validation: 입력 검증
   * - rule: 비지니스규칙 혹은 정책
   * - navigation: 화면 이동
   * - api: 서버통신 혹은 네이티브 연동
   * - permission: 권한
   */
  item_type: SpecItemType;
  /** 유형 내 순번(화면 내부 순차 증가) */
  seq: number;
  /** 상세 스펙 한 줄 요약 */
  title: string;
  /** 상세 스펙(기능, 행동, 검증, 규칙, 화면이동, 통신, 권한) 서술 */
  description: string;
  /** 사실 자체의 생애주기 — 폐기된 스펙은 'deprecated' */
  status: "active" | "deprecated";
  /** 사람 검증 여부 */
  review_status: "draft" | "reviewed";
  /** 마지막 검토자. 미검토(draft)면 null */
  reviewed_by: string | null;
  /** 마지막 검토 시각. 미검토(draft)면 null */
  reviewed_at: string | null;
  /** 마지막 수정 시각 */
  updated_at: string;
}

/**
 * Behavior(행동/Trigger/결과) 전용 확장 필드 포함
 *
 * @remarks
 * `spec_items` + `spec_behavior` 조인
 */
export interface BehaviorItemEntity extends SpecItemEntity {
  /** 사용자 행동, 예: '로그인 버튼을 클릭한다.' */
  action: string;
  /** 행동을 유발하는 트리거. 명시되지 않으면 null */
  trigger: string | null;
  /** 행동에 대한 시스템 반응 */
  result: string;
}

/** 
 * API(서버통신) 전용 확장 필드 포함
 *
 * @remarks
 * `spec_items` + `spec_api` 조인
 */
export interface ApiItemEntity extends SpecItemEntity {
  /** 예: 'POST /api/orders' */
  endpoint: string;
  /** 요청 필드 요약(자유 서술). 없으면 null */
  request_fields: string | null;
  /** 실응답 원문. 확보되지 않았으면 null */
  response_sample: string | null;
}



```