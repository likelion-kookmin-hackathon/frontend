// ===== 공통 타입 (백엔드와 주고받는 JSON 형태와 동일하게 유지) =====
// 날짜/시간은 모두 ISO 8601 문자열 (예: "2026-12-21T19:00:00+09:00")

/** 작업 유형 4종 (기획안 ①) */
export type PersonaType = "planner" | "crammer" | "perfectionist" | "procrastinator";

export type PreferredTime = "morning" | "afternoon" | "night" | "dawn";

/** 설문 5문항 답변 (A-02). 값은 선택지 index (0부터) */
export interface SurveyAnswers {
  startTiming: 0 | 1 | 2 | 3; // 나오자마자 / 일주일 전 / 1~2일 전 / 당일
  planKeeping: 0 | 1 | 2; // 대부분 / 절반 / 거의 못 지킴
  revising: 0 | 1 | 2; // 그렇다 / 가끔 / 아니다
  preferredTime: 0 | 1 | 2 | 3; // 오전 / 오후 / 밤 / 새벽
  focus: 0 | 1 | 2; // 30분 / 1시간 / 2시간 이상
}

/** 온보딩에서 고른 수업 (매주 반복) */
export interface Course {
  name: string;
  section?: string; // "1분반"
  days: number[]; // 0=일 … 6=토
  start: string; // "HH:mm"
}

export interface UserProfile {
  gender?: "female" | "male" | null; // 캐릭터 모습 (마이에서 변경 예정)
  school?: string;
  grade?: number;
  courses?: Course[];
  nickname: string;
  major: string;
  dailyHours: number; // 하루 작업 가능 시간 (A-05)
  preferredTime: PreferredTime;
  focusMinutes: 30 | 60 | 120; // 한 번에 집중하는 시간 -> 작업 조각 길이
  answers: SurveyAnswers;
  primaryType: PersonaType;
  secondaryType?: PersonaType;
  typeSummary: string; // "그래서 일정을 이렇게 짜요" 한두 문장
}

export type AssignmentType = "report" | "coding" | "presentation" | "design" | "exam" | "other";

export type Importance = "required" | "reducible" | "optional"; // 긴급 모드 분류

export interface SubTask {
  id: string;
  title: string;
  estimateMin: number; // 예상 소요 시간(분)
  importance: Importance;
  dropped?: boolean; // 긴급 모드에서 생략된 작업
}

export interface Assignment {
  id: string;
  title: string;
  description?: string; // 추가 요청
  sourceText?: string; // 과제 추가 때 붙여 넣은 공지 원문
  dueAt: string;
  type: AssignmentType;
  status?: string; // 서버 과제 상태 (done 이면 완료)
  persona?: PersonaType; // 과제별 분배 방식 직접 선택 (없으면 사용자 주 유형)
  subtasks: SubTask[]; // 순서 = 선행 관계 (앞 작업이 끝나야 다음 작업)
  emergency?: boolean; // 긴급 마감 모드 적용 여부
  /** 일정 생성 시점 통계 (위험도 계산에 사용) */
  plan?: { freeMin: number; unplacedMin: number; generatedAt: string };
}

/** 배치된 작업 조각 (캘린더 이벤트 1개 = Slot 1개) */
export interface Slot {
  id: string;
  assignmentId: string;
  subtaskId: string;
  title: string;
  start: string;
  end: string;
  done: boolean;
  missed: boolean; // "못 했어요"
  replanned?: boolean; // 못 한 시간이 이미 재조정으로 다시 배치됨 (위험도·진행률 이중 계산 방지)
  actualMin?: number;
}

export type FixedEventKind = "class" | "work" | "etc";

export interface FixedEvent {
  id: string;
  title: string;
  start: string;
  end: string;
  kind: FixedEventKind;
}

/** 반복되는 불가용 시간 (수면, 알바 등). 과제 추가 2단계에서 입력 */
export interface UnavailableBlock {
  id: string;
  label: string;
  days: number[]; // 0=일 … 6=토
  start: string; // "HH:mm"
  end: string; // "HH:mm" (start 보다 작으면 자정을 넘기는 것으로 처리)
  kind: FixedEventKind;
}

export type RiskLevel = "safe" | "caution" | "danger" | "done";

export interface RiskResult {
  level: RiskLevel;
  ratio: number; // 여유율
  remainingMin: number;
  availableMin: number;
  reason: string; // 한 문장 설명 (LLM 또는 템플릿)
}

// ===== 백엔드 API 요청/응답 =====
export interface ClassifyResponse {
  primaryType: PersonaType;
  secondaryType?: PersonaType;
  summary: string;
}

export interface BreakdownRequest {
  title: string;
  description?: string;
  dueAt: string;
  type: AssignmentType;
}
export interface BreakdownResponse {
  subtasks: SubTask[];
}

export interface ScheduleRequest {
  profile: UserProfile;
  assignments: Assignment[];
  /** 유지할 조각: 완료(done) 또는 '못 했어요'(missed) 처리된 것. 시간을 점유하고, 완료분은 남은 시간에서 차감. 나머지만 재배치 */
  doneSlots: Slot[];
  fixedEvents: FixedEvent[];
  now: string;
  loadFactor?: number; // 하루 최대 작업량 배율 (완료 피드백 반영, 기본 1)
}
export interface ScheduleResponse {
  slots: Slot[]; // 새로 배치된 (미완료) 조각들
  stats: Record<string, { freeMin: number; unplacedMin: number }>; // assignmentId별
}

export interface RiskExplainRequest {
  assignment: Assignment;
  risk: Omit<RiskResult, "reason">;
}
export interface RiskExplainResponse {
  reason: string;
}

export interface EmergencyResponse {
  subtasks: SubTask[]; // 필수만 남기고 축소/생략 반영된 작업 목록
}

export type FeedbackKind = "tight" | "ok" | "loose";

export interface FeedbackResult {
  kind: FeedbackKind;
  message: string;
  beforeMin: number; // 하루 최대 작업량 (분) 변경 전
  afterMin: number;
}

/** 복구 제안에서 작업 하나의 변경 전/후 */
export interface ProposalChange {
  title: string;
  assignmentTitle: string;
  before: string[]; // "12/15(화) 20:00~21:00"
  after: string[];
  missed?: boolean; // 못 한 조각이 속한 작업 (맨 위에 표시)
}

/** 긴급 모드에서 작업별 분류 */
export interface EmergencyItem {
  title: string;
  importance: Importance; // required 필수 / reducible 축소 / optional 생략
  beforeMin: number;
  afterMin: number;
}

/** 복구 제안: 수락 전까지 저장되지 않는 새 일정 (못 했어요 / 재조정 / 긴급 모드) */
export interface Proposal {
  id: string;
  serverId?: number; // 실제 서버 제안 번호 (수락할 때 사용)
  kind: "missed" | "reschedule" | "emergency";
  assignmentId?: string;
  message?: string;
  changes: ProposalChange[];
  riskBefore: Record<string, RiskResult>;
  riskAfter: Record<string, RiskResult>;
  unscheduled: { assignmentId: string; title: string; minutes: number }[];
  suggestEmergency: string[]; // 복구해도 위험한 과제 id
  emergencyItems?: EmergencyItem[];
  next: { slots: Slot[]; assignments: Assignment[] }; // 수락하면 이것으로 교체
}

/** 앱 전체 상태 (localStorage 저장) */
/** 서버가 계산한 홈 숫자 (GET /dashboard 의 today·week·unchecked_blocks·briefing). 목 모드에서는 없음 */
export interface ServerBlockRef {
  id: number;
  assignment_id: number;
  task_title: string;
  assignment_title: string;
  start_at: string;
  end_at: string;
}
export interface ServerHome {
  today: {
    planned_minutes: number;
    done_minutes: number;
    progress: number; // 0~1
    blocks_total: number;
    blocks_done: number;
    current_block: ServerBlockRef | null;
    next_block: ServerBlockRef | null;
  };
  week: {
    assignments_total: number;
    assignments_done: number;
    assignments_upcoming: number;
    focus_minutes: number;
    last_week_focus_minutes: number;
    focus_change: number | null; // 지난주 대비 비율 (0.25 = 25% 증가), 비교 불가면 null
  };
  unchecked: ServerBlockRef[];
  briefing: {
    level: "safe" | "caution" | "danger";
    headline: string;
    message: string;
    action: "replan" | "check_blocks" | null;
    assignment_id: number | null;
    shortage_minutes: number;
    block_id: number | null;
  } | null;
}

export interface AppState {
  profile: UserProfile | null;
  assignments: Assignment[];
  slots: Slot[];
  fixedEvents: FixedEvent[];
  /** 반복 불가용 시간 (일정 생성·위험도 계산 때 날짜별 고정 일정으로 펼쳐서 사용) */
  unavailable: UnavailableBlock[];
  /** 과제 유형별 개인 보정 계수 k (⑦) */
  corrections: Partial<Record<AssignmentType, number>>;
  /** 완료 후 피드백: 하루 최대 작업량 조정 배율 */
  loadFactor: number;
  /** 수락 대기 중인 복구 제안 */
  proposal: Proposal | null;
  /** 과제별 완료 피드백 결과 */
  feedback: Record<string, FeedbackResult>;
  /** 서버 홈 숫자 (서버 모드에서만) */
  serverHome?: ServerHome | null;
  /** 등록 중인 과제 (S-04 → S-05, 확정 전) */
  draft: {
    assignment: Assignment;
    slots: Slot[]; // 이 과제를 추가했을 때의 전체 미완료 조각 (확정 시 교체)
    stats: ScheduleResponse["stats"];
    risk?: RiskResult; // 서버가 계산한 위험도 (실제 서버 모드)
  } | null;
  /** 서버가 계산한 과제별 위험도 (실제 서버 모드) */
  serverRisks?: Record<string, RiskResult>;
}
