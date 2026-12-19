"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { AppState, Assignment, FixedEvent, Slot, UnavailableBlock, UserProfile } from "@/types";
import { api } from "./api";
import { getNow, uid } from "./time";
import { makeSeed } from "./mock/seed";
import { allFixedEvents, defaultSleepBlock } from "./recurring";
import { scaleSubtasks } from "./subtasks";

const KEY = "deadline-nav:state:v1";

const EMPTY: AppState = {
  profile: null,
  assignments: [],
  slots: [],
  fixedEvents: [],
  unavailable: [],
  corrections: {},
  loadFactor: 1,
  draft: null,
};

interface Ctx {
  ready: boolean;
  state: AppState;
  setProfile(p: UserProfile): void;
  updateProfile(patch: Partial<UserProfile>): void;
  /** 과제 등록 1단계: 세분화 + 일정 생성 -> draft (S-04 -> S-05) */
  createDraft(
    input: Pick<Assignment, "title" | "description" | "dueAt" | "type" | "persona"> & { totalMin?: number },
  ): Promise<string>;
  /** draft 수정 후 일정 다시 생성 (C-05, B-06) */
  regenerateDraft(a: Assignment): Promise<void>;
  /** draft 과제 값만 바꿈 (일정은 "다시 생성"을 눌러야 갱신) */
  setDraftAssignment(a: Assignment): void;
  confirmDraft(): void;
  cancelDraft(): void;
  toggleSlot(id: string): void;
  markMissed(id: string): void;
  /** AI 일정 재조정 (D-06): 미완료 조각을 남은 일정에 재분배 */
  reschedule(): Promise<void>;
  /** 긴급 마감 모드 (D-07) */
  applyEmergency(assignmentId: string): Promise<void>;
  setLoadFactor(f: number): void;
  addFixedEvent(e: Omit<FixedEvent, "id">): void;
  /** 반복 불가용 시간 (수면, 알바 등) */
  addUnavailable(b: Omit<UnavailableBlock, "id">): void;
  removeUnavailable(id: string): void;
  deleteAssignment(id: string): void;
  loadSeed(): void;
  reset(): void;
}

const AppCtx = createContext<Ctx | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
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

  const value = useMemo<Ctx>(
    () => ({
      ready,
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
      markMissed: (id) =>
        setState((s) => ({
          ...s,
          slots: s.slots.map((x) => (x.id === id ? { ...x, missed: true, done: false } : x)),
        })),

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
    [ready, state, runSchedule],
  );

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

export function useApp(): Ctx {
  const c = useContext(AppCtx);
  if (!c) throw new Error("AppProvider 안에서만 useApp 을 쓸 수 있어요");
  return c;
}
