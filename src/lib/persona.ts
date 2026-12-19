import type { ClassifyResponse, PersonaType, SurveyAnswers } from "@/types";
import { FOCUS_MIN_BY_INDEX, PERSONA_INFO, PREFERRED_TIME_BY_INDEX, PREFERRED_TIME_LABEL } from "./labels";

/**
 * 설문 점수 기반 유형 분류 (A-03). 별도 모델 학습 없음.
 * 점수표는 임시 값이라 기획에 맞춰 자유롭게 조정해도 됨.
 */
export function classifyPersona(a: SurveyAnswers): ClassifyResponse {
  const score: Record<PersonaType, number> = {
    planner: 0,
    crammer: 0,
    perfectionist: 0,
    procrastinator: 0,
  };

  // 시작 시점
  if (a.startTiming === 0) score.planner += 2;
  if (a.startTiming === 1) score.planner += 1;
  if (a.startTiming === 2) {
    score.crammer += 1;
    score.procrastinator += 1;
  }
  if (a.startTiming === 3) {
    score.crammer += 2;
    score.procrastinator += 1;
  }
  // 계획 실천
  if (a.planKeeping === 0) score.planner += 2;
  if (a.planKeeping === 1) score.crammer += 1;
  if (a.planKeeping === 2) score.procrastinator += 2;
  // 수정 반복
  if (a.revising === 0) score.perfectionist += 3;
  if (a.revising === 1) score.perfectionist += 1;
  // 집중 시간이 짧으면 시작 부담이 큰 편
  if (a.focus === 0) score.procrastinator += 1;
  if (a.focus === 2) score.crammer += 1;

  const order: PersonaType[] = ["perfectionist", "procrastinator", "crammer", "planner"]; // 동점 우선순위
  const ranked = order.slice().sort((x, y) => score[y] - score[x]);
  const primaryType = ranked[0];
  const second = ranked[1];
  const secondaryType =
    score[second] > 0 && score[second] >= score[primaryType] / 2 ? second : undefined;

  const info = PERSONA_INFO[primaryType];
  const time = PREFERRED_TIME_LABEL[PREFERRED_TIME_BY_INDEX[a.preferredTime]];
  const focus = FOCUS_MIN_BY_INDEX[a.focus];
  const summary = `${info.name}이에요. ${info.method}. ${time} 시간대를 먼저 쓰고, 작업은 ${focus}분 단위로 나눠요.`;

  return { primaryType, secondaryType, summary };
}
