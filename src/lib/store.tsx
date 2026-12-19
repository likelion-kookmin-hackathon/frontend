"use client";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { AppState, Assignment, FeedbackKind, FeedbackResult, FixedEvent, Proposal, ProposalChange, Slot, UnavailableBlock, UserProfile } from "@/types";
import { USE_MOCK, api } from "./api";
import { makeServer } from "./serverActions";
import { reportError } from "./backend";
import { AUTH_ENABLED, hasSession } from "./auth";
import { getNow, uid } from "./time";
import { makeSeed } from "./mock/seed";
import { allFixedEvents, defaultSleepBlock } from "./recurring";
import { scaleSubtasks } from "./subtasks";
import { calcRisk, updateCorrection } from "./risk";
import { fmtDate, fmtTime } from "./time";

const KEY = USE_MOCK ? "deadline-nav:state:v1" : "deadline-nav:state:server";

const EMPTY: AppState = {
  profile: null,
  assignments: [],
  slots: [],
  fixedEvents: [],
  unavailable: [],
  corrections: {},
  loadFactor: 1,
  proposal: null,
  feedback: {},
  draft: null,
};

export interface Ctx {
  ready: boolean;
  /** 서버 모드에서 첫 불러오기가 실패했을 때의 메시지 (프로필 확인 전이라 온보딩으로 보내면 안 됨) */
  loadError: string | null;
  /** true 면 실제 백엔드와 연결된 상태 */
  serverMode: boolean;
  /** 서버 데이터 다시 불러오기 (목 모드에서는 아무것도 안 함) */
  refresh(): Promise<void>;
  state: AppState;
  setProfile(p: UserProfile): void;
  updateProfile(patch: Partial<UserProfile>): void;
  /** 과제 등록 1단계: 세분화 + 일정 생성 -> draft (S-04 -> S-05) */
  createDraft(
    input: Pick<Assignment, "title" | "description" | "sourceText" | "dueAt" | "type" | "persona"> & { totalMin?: number },
  ): Promise<string>;
  /** draft 수정 후 일정 다시 생성 (C-05, B-06) */
  regenerateDraft(a: Assignment): Promise<void>;
  /** draft 과제 값만 바꿈 (일정은 "다시 생성"을 눌러야 갱신) */
  setDraftAssignment(a: Assignment): void;
  confirmDraft(): void;
  cancelDraft(): void;
  toggleSlot(id: string): void;
  /** "못 했어요": 그 조각을 못 함 처리하고 복구 제안을 만든 뒤 /recovery 로 이동 */
  markMissed(id: string): Promise<void>;
  /** AI 일정 재조정을 바로 적용하지 않고 제안으로 보여줌 */
  proposeReschedule(): Promise<void>;
  /** 긴급 모드 제안 */
  proposeEmergency(assignmentId: string): Promise<void>;
  acceptProposal(): Promise<void>;
  discardProposal(): void;
  /** 과제 완료 후 피드백: 하루 최대 작업량과 보정 계수 조정 */
  submitFeedback(assignmentId: string, kind: FeedbackKind): Promise<FeedbackResult | null>;
  /** AI 일정 재조정 (D-06): 미완료 조각을 남은 일정에 재분배 */
  reschedule(): Promise<void>;
  /** 긴급 마감 모드 (D-07) */
  applyEmergency(assignmentId: string): Promise<void>;
  setLoadFactor(f: number): void;
  addFixedEvent(e: Omit<FixedEvent, "id">, opts?: { propose?: boolean }): void | Promise<void>;
  /** 반복 불가용 시간 (수면, 알바 등) */
  addUnavailable(b: Omit<UnavailableBlock, "id">, opts?: { propose?: boolean }): void | Promise<void>;
  removeUnavailable(id: string): void;
  deleteAssignment(id: string): void;
  loadSeed(): void;
  reset(): void;
}

const AppCtx = createContext<Ctx | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [state, setState] = useState<AppState>(EMPTY);
  const [ready, setReady] = useState(false);
  const ref = useRef<AppState>(EMPTY);
  ref.current = state;

  // 불러오기 / 저장
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(KEY);
      if (raw) setState({ ...EMPTY, ...(JSON.parse(raw) as AppState) });
    } catch {
      /* 저장 데이터가 깨졌으면 빈 상태로 시작 */
    }
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* 용량 초과 등은 무시 */
    }
  }, [state, ready]);

  const settled = (slots: Slot[]) => slots.filter((s) => s.done || s.missed);

  const runSchedule = useCallback(async (assignments: Assignment[], base: AppState) => {
    if (!base.profile) throw new Error("프로필이 없어요");
    const now = getNow();
    // 시간이 지났는데 체크 안 된 조각은 "못 함"으로 처리
    const slots = base.slots.map((s) =>
      !s.done && !s.missed && new Date(s.end) < now ? { ...s, missed: true } : s,
    );
    const keep = settled(slots).map((s) => (s.missed ? { ...s, replanned: true } : s));
    const res = await api.schedule({
      profile: base.profile,
      assignments,
      doneSlots: keep,
      fixedEvents: allFixedEvents(base, new Date(now.getTime() - 86400000), new Date(now.getTime() + 62 * 86400000)),
      now: now.toISOString(),
      loadFactor: base.loadFactor,
    });
    return { keep, res, now };
  }, []);

  /** 복구 제안 만들기: 저장하지 않고 새 일정과 위험도 변화를 계산 */
  const buildProposal = useCallback(
    async (
      kind: Proposal["kind"],
      base: AppState,
      extra: { assignments?: Assignment[]; assignmentId?: string } = {},
    ): Promise<Proposal> => {
      const assignments = extra.assignments ?? base.assignments;
      const { keep, res, now } = await runSchedule(assignments, base);
      const nextAssignments = assignments.map((a) => ({
        ...a,
        plan: { ...(res.stats[a.id] ?? { freeMin: 0, unplacedMin: 0 }), generatedAt: now.toISOString() },
      }));
      const nextState: AppState = { ...base, assignments: nextAssignments, slots: [...keep, ...res.slots] };
      const fmt = (x: Slot) => `${fmtDate(x.start)} ${fmtTime(x.start)}~${fmtTime(x.end)}`;
      const byStart = (x: Slot, y: Slot) => new Date(x.start).getTime() - new Date(y.start).getTime();

      const changes: ProposalChange[] = [];
      for (const a of nextAssignments) {
        for (const st of a.subtasks) {
          const before = base.slots.filter((x) => x.subtaskId === st.id && !x.done && !x.replanned).sort(byStart).map(fmt);
          const after = res.slots.filter((x) => x.subtaskId === st.id).sort(byStart).map(fmt);
          if (before.join("|") !== after.join("|")) {
            const missed = base.slots.some((x) => x.subtaskId === st.id && x.missed && !x.replanned);
            changes.push({ title: st.title, assignmentTitle: a.title, before, after, missed });
          }
        }
      }
      changes.sort((x, y) => Number(!!y.missed) - Number(!!x.missed));
      const riskBefore: Proposal["riskBefore"] = {};
      const riskAfter: Proposal["riskAfter"] = {};
      for (const a of assignments) {
        const prev = base.assignments.find((x) => x.id === a.id) ?? a;
        riskBefore[a.id] = calcRisk(prev, base, now);
        riskAfter[a.id] = calcRisk(nextAssignments.find((x) => x.id === a.id)!, nextState, now);
      }
      return {
        id: uid("pr"),
        kind,
        assignmentId: extra.assignmentId,
        changes,
        riskBefore,
        riskAfter,
        unscheduled: nextAssignments
          .filter((a) => (a.plan?.unplacedMin ?? 0) > 0)
          .map((a) => ({ assignmentId: a.id, title: a.title, minutes: a.plan!.unplacedMin })),
        suggestEmergency: nextAssignments.filter((a) => riskAfter[a.id].level === "danger" && !a.emergency).map((a) => a.id),
        next: { slots: nextState.slots, assignments: nextAssignments },
      };
    },
    [runSchedule],
  );

  // 실제 서버 모드: 서버 동작이 목 동작을 덮어쓴다
  const server = useMemo(
    () =>
      USE_MOCK
        ? null
        : makeServer({ get: () => ref.current, set: (fn) => setState(fn), push: (p) => router.push(p) }),
    [router],
  );

  // 처음 열 때 서버 데이터 불러오기 (서버가 잠자고 있으면 최대 1분 걸려요)
  // 서버 모드: 저장된 프로필이 없으면 첫 불러오기가 끝날 때까지 화면에 ready 를 알리지 않는다
  // (안 그러면 로그인 직후 홈이 "프로필 없음"으로 보고 로그인 화면으로 보내 무한 반복)
  const [synced, setSynced] = useState(USE_MOCK);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [syncTry, setSyncTry] = useState(0);
  useEffect(() => {
    if (!ready || !server) return;
    setLoadError(null);
    (async () => {
      // 로그인 전(세션 없음)에는 서버를 부르지 않는다. 서버가 토큰 없는 요청을 401로 막는다 (AUTH_REQUIRED)
      if (AUTH_ENABLED && !(await hasSession())) return setSynced(true);
      try {
        await server.sync();
        setSynced(true);
      } catch (e) {
        reportError(e);
        setLoadError(e instanceof Error ? e.message : "서버에서 불러오지 못했어요.");
      }
    })();
  }, [ready, server, syncTry]);
  const shownReady = ready && (synced || !!state.profile);

  const mock = useMemo<Ctx>(
    () => ({
      ready: shownReady,
      loadError,
      serverMode: false,
      refresh: async () => {},
      state,
      setProfile: (p) =>
        setState((s) => ({
          ...s,
          profile: p,
          unavailable: s.unavailable.length ? s.unavailable : [defaultSleepBlock(uid("un"))],
        })),
      updateProfile: (patch) => setState((s) => (s.profile ? { ...s, profile: { ...s.profile, ...patch } } : s)),

      async createDraft(input) {
        const cur = ref.current;
        const { totalMin, ...rest } = input;
        const res0 = await api.breakdown({
          title: rest.title,
          description: rest.description,
          dueAt: rest.dueAt,
          type: rest.type,
        });
        const subtasks = totalMin ? scaleSubtasks(res0.subtasks, totalMin) : res0.subtasks;
        const assignment: Assignment = { id: uid("as"), ...rest, subtasks };
        const { res } = await runSchedule([...cur.assignments, assignment], cur);
        setState((s) => ({ ...s, draft: { assignment, slots: res.slots, stats: res.stats } }));
        return assignment.id;
      },

      async regenerateDraft(a) {
        const cur = ref.current;
        const { res } = await runSchedule([...cur.assignments, a], cur);
        setState((s) => ({ ...s, draft: { assignment: a, slots: res.slots, stats: res.stats } }));
      },

      setDraftAssignment: (a) =>
        setState((s) => (s.draft ? { ...s, draft: { ...s.draft, assignment: a } } : s)),

      confirmDraft() {
        setState((s) => {
          if (!s.draft) return s;
          const now = getNow().toISOString();
          const all = [...s.assignments, s.draft.assignment].map((a) => ({
            ...a,
            plan: { ...(s.draft!.stats[a.id] ?? { freeMin: 0, unplacedMin: 0 }), generatedAt: now },
          }));
          return { ...s, assignments: all, slots: [...settled(s.slots), ...s.draft.slots], draft: null };
        });
      },
      cancelDraft: () => setState((s) => ({ ...s, draft: null })),

      toggleSlot: (id) =>
        setState((s) => ({
          ...s,
          slots: s.slots.map((x) => (x.id === id ? { ...x, done: !x.done, missed: false } : x)),
        })),
      async markMissed(id) {
        const cur = ref.current;
        const slots = cur.slots.map((x) => (x.id === id ? { ...x, missed: true, done: false } : x));
        const base = { ...cur, slots };
        setState((s) => ({ ...s, slots }));
        const proposal = await buildProposal("missed", base);
        setState((s) => ({ ...s, proposal }));
        router.push("/recovery");
      },

      async proposeReschedule() {
        const proposal = await buildProposal("reschedule", ref.current);
        setState((s) => ({ ...s, proposal }));
        router.push("/recovery");
      },

      async proposeEmergency(assignmentId) {
        const cur = ref.current;
        const target = cur.assignments.find((a) => a.id === assignmentId);
        if (!target) return;
        const { subtasks } = await api.emergency(target);
        const updated = cur.assignments.map((a) => (a.id === assignmentId ? { ...a, subtasks, emergency: true } : a));
        const proposal = await buildProposal("emergency", cur, { assignments: updated, assignmentId });
        proposal.message = "이것만 해도 제출은 돼요. 필수 작업만 남기고 나머지는 줄이거나 뺐어요.";
        proposal.emergencyItems = target.subtasks.map((st) => {
          const now = subtasks.find((x) => x.id === st.id);
          return {
            title: st.title,
            importance: st.importance,
            beforeMin: st.estimateMin,
            afterMin: now?.dropped ? 0 : (now?.estimateMin ?? st.estimateMin),
          };
        });
        setState((s) => ({ ...s, proposal }));
        router.push("/recovery");
      },

      acceptProposal: async () =>
        setState((s) =>
          s.proposal
            ? { ...s, assignments: s.proposal.next.assignments, slots: s.proposal.next.slots, proposal: null }
            : s,
        ),
      discardProposal: () => setState((s) => ({ ...s, proposal: null })),

      async submitFeedback(assignmentId, kind) {
        const cur = ref.current;
        const a = cur.assignments.find((x) => x.id === assignmentId);
        if (!a || !cur.profile) return null;
        const factor = kind === "tight" ? 0.875 : kind === "loose" ? 1.125 : 1;
        const beforeMin = Math.round(cur.profile.dailyHours * 60 * cur.loadFactor);
        const loadFactor = Math.min(1.5, Math.max(0.5, cur.loadFactor * factor));
        const afterMin = Math.round(cur.profile.dailyHours * 60 * loadFactor);
        const est = a.subtasks.filter((x) => !x.dropped).reduce((n, x) => n + x.estimateMin, 0);
        const actual = est * (kind === "tight" ? 1.25 : kind === "loose" ? 0.85 : 1);
        const k = updateCorrection(cur.corrections[a.type] ?? 1, actual, est);
        const message =
          kind === "tight"
            ? "빡빡했군요. 다음 계획부터 하루 작업량을 줄일게요"
            : kind === "loose"
              ? "여유로웠군요. 다음 계획부터 하루 작업량을 조금 늘릴게요"
              : "적당했군요. 지금 작업량을 그대로 유지할게요";
        const result: FeedbackResult = { kind, message, beforeMin, afterMin };
        setState((s) => ({
          ...s,
          loadFactor,
          corrections: { ...s.corrections, [a.type]: k },
          feedback: { ...s.feedback, [assignmentId]: result },
        }));
        return result;
      },

      async reschedule() {
        const cur = ref.current;
        const { keep, res, now } = await runSchedule(cur.assignments, cur);
        setState((s) => ({
          ...s,
          slots: [...keep, ...res.slots],
          assignments: s.assignments.map((a) => ({
            ...a,
            plan: { ...(res.stats[a.id] ?? { freeMin: 0, unplacedMin: 0 }), generatedAt: now.toISOString() },
          })),
        }));
      },

      async applyEmergency(assignmentId) {
        const cur = ref.current;
        const target = cur.assignments.find((a) => a.id === assignmentId);
        if (!target) return;
        const { subtasks } = await api.emergency(target);
        const updated = cur.assignments.map((a) => (a.id === assignmentId ? { ...a, subtasks, emergency: true } : a));
        const { keep, res, now } = await runSchedule(updated, cur);
        setState((s) => ({
          ...s,
          slots: [...keep, ...res.slots],
          assignments: updated.map((a) => ({
            ...a,
            plan: { ...(res.stats[a.id] ?? { freeMin: 0, unplacedMin: 0 }), generatedAt: now.toISOString() },
          })),
        }));
      },

      setLoadFactor: (f) => setState((s) => ({ ...s, loadFactor: Math.min(1.5, Math.max(0.5, f)) })),
      addUnavailable: (b) =>
        setState((s) => ({ ...s, unavailable: [...s.unavailable, { ...b, id: uid("un") }] })),
      removeUnavailable: (id) => setState((s) => ({ ...s, unavailable: s.unavailable.filter((x) => x.id !== id) })),
      addFixedEvent: (e) => setState((s) => ({ ...s, fixedEvents: [...s.fixedEvents, { ...e, id: uid("fx") }] })),
      deleteAssignment: (id) =>
        setState((s) => ({
          ...s,
          assignments: s.assignments.filter((a) => a.id !== id),
          slots: s.slots.filter((x) => x.assignmentId !== id),
        })),
      loadSeed: () => setState(makeSeed(getNow())),
      reset: () => setState(EMPTY),
    }),
    [shownReady, loadError, state, runSchedule, buildProposal, router],
  );
  const value = useMemo<Ctx>(() => {
    if (!server) return mock;
    const { sync, ...over } = server;
    // 호출하는 화면에서 따로 에러를 처리하지 않는 동작은 에러를 상단 배너로 보여주고 삼킨다
    const safe = <A extends unknown[], R>(fn: (...a: A) => Promise<R>, fallback: R) =>
      (async (...a: A) => {
        try {
          return await fn(...a);
        } catch (e) {
          reportError(e);
          return fallback;
        }
      });
    return {
      ...mock,
      ...over,
      markMissed: safe(over.markMissed!, undefined),
      proposeReschedule: safe(over.proposeReschedule!, undefined),
      proposeEmergency: safe(over.proposeEmergency!, undefined),
      submitFeedback: safe(over.submitFeedback!, null),
      addUnavailable: safe(over.addUnavailable as (b: never, o?: never) => Promise<void>, undefined),
      addFixedEvent: safe(over.addFixedEvent as (b: never, o?: never) => Promise<void>, undefined),
      serverMode: true,
      refresh: async () => {
        if (loadError) return setSyncTry((n) => n + 1);
        await sync();
      },
    } as Ctx;
  }, [mock, server, loadError]);

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

export function useApp(): Ctx {
  const c = useContext(AppCtx);
  if (!c) throw new Error("AppProvider 안에서만 useApp 을 쓸 수 있어요");
  return c;
}
