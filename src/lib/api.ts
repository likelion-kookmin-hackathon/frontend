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

const BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`API ${path} 실패 (${res.status})`);
  return (await res.json()) as T;
}

const httpApi: Api = {
  classify: (answers) => post("/api/onboarding/classify", { answers }),
  breakdown: (req) => post("/api/assignments/breakdown", req),
  schedule: (req) => post("/api/schedule/generate", req),
  explainRisk: (req) => post("/api/risk/explain", req),
  emergency: (assignment) => post("/api/assignments/emergency", { assignment }),
};

export const USE_MOCK = process.env.NEXT_PUBLIC_USE_MOCK !== "false";
export const api: Api = USE_MOCK ? mockApi : httpApi;
