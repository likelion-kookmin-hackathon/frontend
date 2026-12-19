/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * 실제 백엔드(FastAPI) 연결 계층.
 * - call(): fetch 래퍼 (타임아웃 60초, 에러 메시지 정리, "처리 중" 카운터)
 * - 서버 코드값 <-> 프론트 타입 변환 (map*)
 * 화면 코드는 직접 부르지 않고 store 를 통해서만 사용한다.
 */
import { useSyncExternalStore } from "react";
import type { AssignmentType, FixedEventKind, PersonaType, RiskResult, Slot, SubTask } from "@/types";
import { fmtDate, fmtTime } from "./time";
import { AUTH_ENABLED, getAccessToken, signOut } from "./auth";

export const BASE = (process.env.NEXT_PUBLIC_API_BASE_URL || "https://remind-backend-4aw1.onrender.com").replace(/\/$/, "");
export const DEMO_TOKEN = process.env.NEXT_PUBLIC_DEMO_TOKEN;

/** 서버 day_of_week: 일요일=0 … 토요일=6 (백엔드 스키마 기준). 월요일=0 서버라면 true 로 */
export const SERVER_DOW_MON0 = false;

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

// ---------- 상태 (처리 중 / 마지막 에러) ----------
interface Status {
  pending: number;
  error: string | null;
}
let status: Status = { pending: 0, error: null };
const subs = new Set<() => void>();
function setStatus(patch: Partial<Status>) {
  status = { ...status, ...patch };
  subs.forEach((f) => f());
}
export function reportError(e: unknown) {
  const msg = e instanceof Error ? e.message : String(e);
  console.error("[backend]", e);
  setStatus({ error: msg });
}
export function clearError() {
  setStatus({ error: null });
}
export function useBackendStatus(): Status {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => status,
    () => status,
  );
}

function errMessage(detail: unknown, fallback: string): string {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) return detail.map((d: any) => d?.msg ?? JSON.stringify(d)).join(", ");
  if (detail && typeof detail === "object") return (detail as any).message ?? JSON.stringify(detail);
  return fallback;
}

export async function call<T = any>(
  method: "GET" | "POST" | "PATCH" | "DELETE",
  path: string,
  body?: unknown,
  o: { timeoutMs?: number; headers?: Record<string, string>; quiet?: boolean } = {},
): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), o.timeoutMs ?? 60000);
  if (!o.quiet) setStatus({ pending: status.pending + 1 });
  try {
    const token = await getAccessToken();
    const res = await fetch(`${BASE}${path}`, {
      method,
      headers: {
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(o.headers ?? {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
    });
    if (res.status === 401 && token && AUTH_ENABLED) {
      // 로그인이 만료됐거나 잘못된 토큰: 다시 로그인
      await signOut();
      window.location.href = "/onboarding";
      throw new ApiError(401, "로그인이 만료됐어요. 다시 로그인해 주세요.");
    }
    if (!res.ok) {
      let detail: unknown = null;
      try {
        detail = (await res.json())?.detail;
      } catch {
        /* 본문이 JSON 이 아님 */
      }
      throw new ApiError(res.status, errMessage(detail, `서버 오류 (${res.status}) ${method} ${path}`));
    }
    if (res.status === 204) return undefined as T;
    const text = await res.text();
    return (text ? JSON.parse(text) : undefined) as T;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    if (e instanceof DOMException && e.name === "AbortError") throw new Error("서버 응답이 너무 늦어요. 잠시 뒤 다시 시도해 주세요.");
    throw new Error("서버에 연결하지 못했어요. (서버가 켜지는 중이거나 CORS 설정이 필요할 수 있어요)");
  } finally {
    clearTimeout(timer);
    if (!o.quiet) setStatus({ pending: Math.max(0, status.pending - 1) });
  }
}

// ---------- 코드값 변환 ----------
export const CATEGORY_TO_SERVER: Record<AssignmentType, string> = {
  report: "report",
  coding: "coding",
  presentation: "presentation",
  exam: "exam",
  design: "etc",
  other: "etc",
};
export function categoryFromServer(c: string): AssignmentType {
  if (c === "report" || c === "coding" || c === "presentation" || c === "exam") return c;
  return "other";
}

export function personaFromServer(t: string | null | undefined): PersonaType {
  switch (t) {
    case "planner":
      return "planner";
    case "deadline_driven":
    case "crammer":
      return "crammer";
    case "perfectionist":
      return "perfectionist";
    default:
      return "procrastinator"; // slow_starter
  }
}
export const MODE_BY_PERSONA: Record<PersonaType, string> = {
  planner: "uniform",
  crammer: "midterm",
  perfectionist: "time_limit",
  procrastinator: "small_first",
};

export const Q1 = ["immediately", "week_before", "day_before", "same_day"];
export const Q2 = ["mostly", "half", "rarely"];
export const Q3 = ["yes", "sometimes", "no"];
export const Q4 = ["morning", "afternoon", "night", "dawn"];
export const Q5 = [30, 60, 120];

export function kindToServer(k: FixedEventKind): string {
  return k === "work" ? "job" : k;
}
export function kindFromServer(k: string): FixedEventKind {
  if (k === "class") return "class";
  if (k === "job") return "work";
  return "etc";
}
/** 우리 요일(일=0) <-> 서버 요일 */
export const dowToServer = (d: number) => (SERVER_DOW_MON0 ? (d + 6) % 7 : d);
export const dowFromServer = (d: number) => (SERVER_DOW_MON0 ? (d + 1) % 7 : d);

export const listOf = (x: any, ...keys: string[]): any[] => {
  if (Array.isArray(x)) return x;
  for (const k of [...keys, "items", "results", "data"]) if (x && Array.isArray(x[k])) return x[k];
  return [];
};

export function mapRisk(r: any): RiskResult {
  const level = r?.level === "caution" || r?.level === "danger" ? r.level : "safe";
  const needed = Number(r?.needed_minutes ?? 0);
  const assigned = Number(r?.assigned_minutes ?? 0);
  const spare = Number(r?.spare_minutes ?? 0);
  const ratio = typeof r?.ratio === "number" && isFinite(r.ratio) ? r.ratio : needed > 0 ? (assigned + spare) / needed : 9;
  return { level, ratio, remainingMin: needed, availableMin: assigned + spare, reason: r?.reason ?? "" };
}

export function mapTask(t: any): SubTask {
  const est = Number(t.est_minutes ?? 0);
  const reduced = t.reduced_minutes;
  const importance = t.required === false ? (reduced != null ? "reducible" : "optional") : "required";
  return {
    id: String(t.id),
    title: t.title ?? "작업",
    estimateMin: est,
    importance: importance as SubTask["importance"],
    dropped: t.status === "skipped" ? true : undefined,
  };
}

export function mapBlock(b: any): Slot {
  return {
    id: b.id != null ? String(b.id) : `p_${b.task_id}_${b.start_at}`,
    assignmentId: String(b.assignment_id),
    subtaskId: String(b.task_id),
    title: b.task_title ?? b.title ?? "작업",
    start: b.start_at,
    end: b.end_at,
    done: b.status === "done",
    missed: b.status === "missed",
  };
}

export function fmtItem(x: any): string {
  if (typeof x === "string") {
    if (!/^\d{4}-\d\d-\d\d/.test(x)) return x;
    const d = new Date(x);
    return isNaN(d.getTime()) ? x : `${fmtDate(d)} ${fmtTime(d)}`;
  }
  if (x && (x.start_at || x.start)) {
    const s = x.start_at ?? x.start;
    const e = x.end_at ?? x.end;
    return `${fmtDate(s)} ${fmtTime(s)}~${fmtTime(e)}`;
  }
  return String(x);
}

export const round15 = (m: number) => Math.max(15, Math.round(m / 15) * 15);
export const hhmm = (s: string) => String(s).slice(0, 5);
