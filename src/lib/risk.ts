import type { AppState, Assignment, AssignmentType, RiskLevel, RiskResult, Slot } from "@/types";
import { freeCapacityMin } from "./scheduler";
import { allFixedEvents } from "./recurring";
import { fmtMin, slotMinutes } from "./time";

// 위험도 기준 (기획안 ④, 조정 가능한 설계값)
export const SAFE_RATIO = 1.3;
export const CAUTION_RATIO = 1.0;

/**
 * 여유율 = 마감 전 확보 가능한 시간 / (남은 예상 시간 × k)
 *  - 확보 가능한 시간 = 이 과제에 배치된 미완료 미래 조각 + 아직 비어 있는 여유 시간
 *  - 남은 예상 시간 = 미완료 조각(못 한 것 포함) + 배치하지 못한 시간
 */
export function calcRisk(
  a: Assignment,
  state: Pick<AppState, "profile" | "slots" | "fixedEvents" | "loadFactor" | "corrections"> &
    Partial<Pick<AppState, "unavailable">>,
  now: Date,
): RiskResult {
  const mine = state.slots.filter((s) => s.assignmentId === a.id);
  const undone = mine.filter((s) => !s.done && !s.replanned);
  const unplaced = a.plan?.unplacedMin ?? 0;
  const remainingMin = undone.reduce((n, s) => n + slotMinutes(s), 0) + unplaced;

  if (remainingMin <= 0) {
    return { level: "done", ratio: Infinity, remainingMin: 0, availableMin: 0, reason: "모든 작업을 끝냈어요." };
  }

  const nowMs = now.getTime();
  const placedFuture = undone
    .filter((s) => !s.missed && new Date(s.end).getTime() > nowMs && new Date(s.end).getTime() <= new Date(a.dueAt).getTime())
    .reduce((n, s) => n + slotMinutes(s), 0);
  const fixed = allFixedEvents(state, new Date(nowMs - 86400000), new Date(a.dueAt));
  const free = state.profile
    ? freeCapacityMin(state.profile, fixed, state.slots, a.dueAt, nowMs, state.loadFactor)
    : 0;
  const availableMin = placedFuture + free;
  const k = state.corrections[a.type as AssignmentType] ?? 1;
  const ratio = availableMin / (remainingMin * k);

  let level: RiskLevel = ratio >= SAFE_RATIO ? "safe" : ratio >= CAUTION_RATIO ? "caution" : "danger";
  if (unplaced > 0) level = "danger";

  const shortage = Math.max(0, remainingMin * k - availableMin);
  return { level, ratio, remainingMin, availableMin, reason: reasonFor(level, shortage) };
}

/** 위험 이유 한 문장 (기본 템플릿. 백엔드 LLM 설명을 쓰면 api.explainRisk 로 덮어쓰기) */
export function reasonFor(level: RiskLevel, shortageMin: number): string {
  if (level === "danger") return `마감 전에 ${fmtMin(shortageMin || 30)}이 부족해요. 일정을 다시 짜거나 긴급 모드를 써보세요.`;
  if (level === "caution") return "여유가 많지 않아요. 한 번 더 밀리면 위험해질 수 있어요.";
  if (level === "safe") return "여유 있게 진행 중이에요.";
  return "모든 작업을 끝냈어요.";
}

/** 진행률 (D-04): 완료한 조각 시간 / 전체 조각 시간 (배치 못 한 시간 포함) */
export function calcProgress(a: Assignment, slots: Slot[]): number {
  const mine = slots.filter((s) => s.assignmentId === a.id);
  const done = mine.filter((s) => s.done).reduce((n, s) => n + slotMinutes(s), 0);
  const rest = mine.filter((s) => !s.done && !s.replanned).reduce((n, s) => n + slotMinutes(s), 0) + (a.plan?.unplacedMin ?? 0);
  const total = done + rest;
  return total === 0 ? 0 : Math.min(1, done / total);
}

/** 개인 소요 시간 보정 계수 갱신 (⑦, 지수이동평균). 완료 시 실제 시간을 입력받는 UI가 붙으면 호출 */
export function updateCorrection(k: number, actualMin: number, estimateMin: number, alpha = 0.3): number {
  if (estimateMin <= 0 || actualMin <= 0) return k;
  return (1 - alpha) * k + alpha * (actualMin / estimateMin);
}
