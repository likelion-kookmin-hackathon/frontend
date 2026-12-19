import type { Assignment, AppState, RiskResult } from "@/types";
import { USE_MOCK } from "./api";
import { calcRisk } from "./risk";

const DONE: RiskResult = { level: "done", ratio: 9, remainingMin: 0, availableMin: 0, reason: "모든 작업을 끝냈어요." };

/** 화면에서 쓰는 위험도. 실제 서버 모드면 서버가 계산한 값을 우선 사용한다 */
export function riskOf(a: Assignment, state: AppState, now: Date): RiskResult {
  if (!USE_MOCK) {
    if (a.status === "done") return DONE;
    const mine = state.slots.filter((s) => s.assignmentId === a.id);
    if (mine.length > 0 && mine.every((s) => s.done)) return DONE;
    const r = state.serverRisks?.[a.id];
    if (r) return r;
  }
  return calcRisk(a, state, now);
}
