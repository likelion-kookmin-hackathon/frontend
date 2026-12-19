import type { AssignmentType, PersonaType, PreferredTime, RiskLevel, SurveyAnswers } from "@/types";

// 서비스 이름은 팀에서 정하면 여기만 바꾸세요 (임시)
export const APP_NAME = "Re:mind";

export const PERSONA_INFO: Record<
  PersonaType,
  { emoji: string; name: string; trait: string; method: string }
> = {
  planner: {
    emoji: "📅",
    name: "계획 실천형",
    trait: "계획적으로 꾸준히 작업",
    method: "마감일까지 균등하게 나눠 배치해요",
  },
  crammer: {
    emoji: "🔥",
    name: "마감 몰입형",
    trait: "마감 직전에 집중해서 작업",
    method: "중간 마감을 두고, 마감 전에 집중 블록을 배치해요",
  },
  perfectionist: {
    emoji: "🎯",
    name: "완벽주의형",
    trait: "세부 작업에 많은 시간을 투자",
    method: "단계별 제한 시간을 두고, 수정 전용 시간을 따로 확보해요",
  },
  procrastinator: {
    emoji: "🌱",
    name: "시작 지연형",
    trait: "작업 시작에 부담을 느낌",
    method: "첫 작업을 15분짜리 작은 미션으로 만들어 오늘 바로 배치해요",
  },
};

export const ASSIGNMENT_TYPE_LABEL: Record<AssignmentType, string> = {
  report: "보고서",
  coding: "코딩",
  presentation: "발표",
  design: "디자인",
  exam: "시험 준비",
  other: "기타",
};

export const PREFERRED_TIME_LABEL: Record<PreferredTime, string> = {
  morning: "오전",
  afternoon: "오후",
  night: "밤",
  dawn: "새벽",
};

export const RISK_LABEL: Record<RiskLevel, string> = {
  safe: "안전",
  caution: "주의",
  danger: "위험",
  done: "완료",
};

export const RISK_COLOR: Record<RiskLevel, string> = {
  safe: "#2e9e5b",
  caution: "#e0a100",
  danger: "#d64545",
  done: "#8a8f98",
};

/** 온보딩 설문 5문항 (A-02) */
export const SURVEY: {
  key: keyof SurveyAnswers;
  question: string;
  options: string[];
}[] = [
  {
    key: "startTiming",
    question: "과제를 보통 언제 시작하나요?",
    options: ["나오자마자", "일주일 전", "1~2일 전", "당일"],
  },
  {
    key: "planKeeping",
    question: "세운 계획을 얼마나 지키나요?",
    options: ["대부분 지켜요", "절반 정도", "거의 못 지켜요"],
  },
  {
    key: "revising",
    question: "제출 직전까지 계속 고치는 편인가요?",
    options: ["그렇다", "가끔", "아니다"],
  },
  {
    key: "preferredTime",
    question: "주로 언제 작업하나요?",
    options: ["오전", "오후", "밤", "새벽"],
  },
  {
    key: "focus",
    question: "한 번에 얼마나 집중하나요?",
    options: ["30분", "1시간", "2시간 이상"],
  },
];

export const PREFERRED_TIME_BY_INDEX: PreferredTime[] = ["morning", "afternoon", "night", "dawn"];
export const FOCUS_MIN_BY_INDEX: (30 | 60 | 120)[] = [30, 60, 120];

/** 유형 결과 화면: 한 줄 소개 */
export const PERSONA_TAGLINE: Record<PersonaType, string> = {
  planner: "계획을 세우고\n꾸준히 실천하는 타입이에요.",
  crammer: "마감이 가까워질수록\n집중력이 올라가는 타입이에요.",
  perfectionist: "세부 작업에\n시간을 많이 쓰는 타입이에요.",
  procrastinator: "시작이 가장 어려운\n타입이에요.",
};

/** 유형 결과 화면: "AI는 이렇게 일정을 짜요" 4줄 (icon 은 Icon 이름) */
export const PERSONA_HOW: Record<PersonaType, { icon: "flag" | "clock" | "chart" | "calendar"; title: string; desc: string }[]> = {
  planner: [
    { icon: "flag", title: "마감일까지 균등하게 나눠요", desc: "매일 비슷한 양으로 배치해요" },
    { icon: "clock", title: "선호하는 시간에 먼저 넣어요", desc: "{time} 시간에 {focus}씩 배치해요" },
    { icon: "chart", title: "위험도를 꾸준히 안전하게", desc: "계획이 밀리면 바로 알려 드려요" },
    { icon: "calendar", title: "여유 시간 1일을 남겨요", desc: "마감 하루 전에는 일정을 비워 둬요" },
  ],
  crammer: [
    { icon: "flag", title: "중간 마감을 하나 둬요", desc: "마감 3일 전에 초안 점검 일정을 넣어요" },
    { icon: "clock", title: "마감 전에 집중 블록을 몰아요", desc: "{time} 시간에 {focus}씩 배치해요" },
    { icon: "chart", title: "위험도는 ‘주의’까지만", desc: "더 미뤄지면 일정을 당겨서 알려 드려요" },
    { icon: "calendar", title: "여유 시간 1일을 남겨요", desc: "마감 하루 전에는 일정을 비워 둬요" },
  ],
  perfectionist: [
    { icon: "flag", title: "단계마다 제한 시간을 둬요", desc: "한 단계에 너무 오래 머물지 않게 도와요" },
    { icon: "clock", title: "수정 전용 시간을 확보해요", desc: "{time} 시간에 {focus}씩 배치해요" },
    { icon: "chart", title: "위험도는 일찍 알려 드려요", desc: "고치다 마감이 밀리기 전에 알려 드려요" },
    { icon: "calendar", title: "여유 시간 1일을 남겨요", desc: "마감 하루 전에는 일정을 비워 둬요" },
  ],
  procrastinator: [
    { icon: "flag", title: "첫 작업은 15분 미션이에요", desc: "부담 없이 오늘 바로 시작해요" },
    { icon: "clock", title: "작은 조각으로 나눠 배치해요", desc: "{time} 시간에 {focus}씩 배치해요" },
    { icon: "chart", title: "위험도를 자주 확인해 드려요", desc: "밀리기 전에 먼저 알려 드려요" },
    { icon: "calendar", title: "여유 시간 1일을 남겨요", desc: "마감 하루 전에는 일정을 비워 둬요" },
  ],
};

export const START_CHIP = ["나오자마자 시작", "일주일 전 시작", "1~2일 전 시작", "당일 시작"];
export const KEEP_CHIP = ["계획은 대부분 지켜요", "계획은 절반쯤", "계획은 거의 못 지켜요"];
export const FOCUS_CHIP = ["30분 집중", "1시간 집중", "2시간 이상 집중"];

/** 온보딩 입력을 단계 사이에 잠깐 저장하는 sessionStorage 키 */
export const ONB_KEY = "remind:onboarding";

/** 선호 시간대의 시간 범위 (과제 추가 2단계, 과제 상세) */
export const PREF_RANGE: Record<PreferredTime, string> = {
  morning: "06:00 – 12:00",
  afternoon: "12:00 – 18:00",
  night: "18:00 – 24:00",
  dawn: "00:00 – 06:00",
};
