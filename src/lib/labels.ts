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
