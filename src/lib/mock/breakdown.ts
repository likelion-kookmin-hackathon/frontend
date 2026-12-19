import type { Assignment, AssignmentType, BreakdownRequest, Importance, SubTask } from "@/types";
import { uid } from "../time";

// 백엔드 LLM이 만들어 줄 과제 세분화를 흉내 내는 템플릿 (목 모드 전용)
const TEMPLATES: Record<AssignmentType, [string, number, Importance][]> = {
  report: [
    ["자료 조사", 120, "required"],
    ["목차 구성", 45, "required"],
    ["초안 작성", 180, "required"],
    ["수정·보완", 90, "reducible"],
    ["참고문헌·서식 정리", 30, "optional"],
  ],
  coding: [
    ["요구사항 분석", 60, "required"],
    ["설계", 90, "required"],
    ["핵심 기능 구현", 240, "required"],
    ["테스트·디버깅", 120, "required"],
    ["문서화·리팩터링", 60, "optional"],
  ],
  presentation: [
    ["자료 조사", 90, "required"],
    ["PPT 제작", 150, "required"],
    ["대본 작성", 60, "reducible"],
    ["발표 연습", 90, "required"],
  ],
  design: [
    ["자료 조사", 60, "required"],
    ["아이디어 스케치", 90, "required"],
    ["시안 제작", 180, "required"],
    ["수정", 90, "reducible"],
    ["출력·제출 준비", 30, "required"],
  ],
  exam: [
    ["범위 정리", 45, "required"],
    ["개념 학습", 180, "required"],
    ["문제 풀이", 150, "required"],
    ["오답 복습", 90, "reducible"],
  ],
  other: [
    ["준비", 60, "required"],
    ["본 작업", 150, "required"],
    ["마무리", 45, "reducible"],
  ],
};

export function makeSubtasks(req: BreakdownRequest): SubTask[] {
  return TEMPLATES[req.type].map(([title, estimateMin, importance]) => ({
    id: uid("st"),
    title,
    estimateMin,
    importance,
  }));
}

/** 긴급 마감 모드: 생략 가능 작업은 빼고, 축소 가능 작업은 절반으로 (⑥) */
export function applyEmergency(a: Assignment): SubTask[] {
  return a.subtasks.map((s) => {
    if (s.importance === "optional") return { ...s, dropped: true };
    if (s.importance === "reducible")
      return { ...s, estimateMin: Math.max(15, Math.round(s.estimateMin / 2 / 15) * 15) };
    return s;
  });
}
