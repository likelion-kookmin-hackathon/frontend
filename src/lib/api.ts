/**
 * 백엔드 호출은 전부 이 파일을 거친다. (화면 코드는 api.xxx() 만 사용)
 * NEXT_PUBLIC_USE_MOCK=true  -> 목 구현 (백엔드 없이 동작)
 * NEXT_PUBLIC_USE_MOCK=false -> 실제 백엔드. 엔드포인트는 docs/API_SPEC.md 참고
 */
import type {
  Assignment,
  BreakdownRequest,
  BreakdownResponse,
  ClassifyResponse,
  EmergencyResponse,
  RiskExplainRequest,
  RiskExplainResponse,
  ScheduleRequest,
  ScheduleResponse,
  SurveyAnswers,
} from "@/types";
import { classifyPersona } from "./persona";
import { applyEmergency, makeSubtasks } from "./mock/breakdown";
import { generateSchedule } from "./scheduler";
import { reasonFor } from "./risk";
import { Q1, Q2, Q3, Q4, Q5, call, personaFromServer } from "./backend";

export interface Api {
  classify(answers: SurveyAnswers): Promise<ClassifyResponse>;
  breakdown(req: BreakdownRequest): Promise<BreakdownResponse>;
  schedule(req: ScheduleRequest): Promise<ScheduleResponse>;
  explainRisk(req: RiskExplainRequest): Promise<RiskExplainResponse>;
  emergency(assignment: Assignment): Promise<EmergencyResponse>;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const mockApi: Api = {
  async classify(answers) {
    await sleep(500);
    return classifyPersona(answers);
  },
  async breakdown(req) {
    await sleep(700);
    return { subtasks: makeSubtasks(req) };
  },
  async schedule(req) {
    await sleep(500);
    return generateSchedule(req);
  },
  async explainRisk(req) {
    const shortage = Math.max(0, req.risk.remainingMin - req.risk.availableMin);
    return { reason: reasonFor(req.risk.level, shortage) };
  },
  async emergency(assignment) {
    await sleep(600);
    return { subtasks: applyEmergency(assignment) };
  },
};

const FORCE_MOCK_KEY = "remind:forceMock";

/** 목 사용 여부: env 가 "false" 가 아니거나, 마이페이지에서 "목 데이터로 전환"을 켠 경우 */
function decideMock(): boolean {
  if (process.env.NEXT_PUBLIC_USE_MOCK !== "false") return true;
  try {
    if (typeof window !== "undefined" && window.localStorage.getItem(FORCE_MOCK_KEY) === "1") return true;
  } catch {
    /* 무시 */
  }
  return false;
}
export const USE_MOCK = decideMock();
export const ENV_SERVER = process.env.NEXT_PUBLIC_USE_MOCK === "false";
export function isForceMock(): boolean {
  try {
    return window.localStorage.getItem(FORCE_MOCK_KEY) === "1";
  } catch {
    return false;
  }
}
export function setForceMock(on: boolean) {
  try {
    if (on) window.localStorage.setItem(FORCE_MOCK_KEY, "1");
    else window.localStorage.removeItem(FORCE_MOCK_KEY);
  } catch {
    /* 무시 */
  }
}

// 실제 서버에서는 설문(classify)만 api 를 거치고, 나머지는 store 의 서버 모드가 직접 처리한다
const httpApi: Api = {
  async classify(a) {
    const r = await call("POST", "/survey", {
      q1_start: Q1[a.startTiming],
      q2_keep_plan: Q2[a.planKeeping],
      q3_revise: Q3[a.revising],
      q4_time: Q4[a.preferredTime],
      q5_focus: Q5[a.focus],
    });
    return {
      primaryType: personaFromServer(r.type_primary),
      secondaryType: r.type_secondary ? personaFromServer(r.type_secondary) : undefined,
      summary: r.explanation ?? r.type_label ?? "",
    };
  },
  breakdown: mockApi.breakdown,
  schedule: mockApi.schedule,
  explainRisk: mockApi.explainRisk,
  emergency: mockApi.emergency,
};

export const api: Api = USE_MOCK ? mockApi : httpApi;
