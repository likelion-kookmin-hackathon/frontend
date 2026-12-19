/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * 실제 서버 모드 동작. mock 모드의 store 동작 위에 덮어써서 사용한다. (store.tsx 의 makeServer)
 * 서버가 "지금 시각"과 "일정 계산"을 모두 맡고, 프론트는 변경 후 sync() 로 서버 상태를 다시 읽는다.
 */
import type {
  AppState,
  Assignment,
  AssignmentType,
  EmergencyItem,
  FeedbackKind,
  FeedbackResult,
  FixedEvent,
  Proposal,
  RiskResult,
  ServerHome,
  Slot,
  UnavailableBlock,
  UserProfile,
} from "@/types";
import {
  CATEGORY_TO_SERVER,
  DEMO_TOKEN,
  MODE_BY_PERSONA,
  call,
  categoryFromServer,
  dowFromServer,
  dowToServer,
  fmtItem,
  hhmm,
  kindFromServer,
  kindToServer,
  listOf,
  mapBlock,
  mapRisk,
  mapTask,
  personaFromServer,
  reportError,
  round15,
} from "./backend";
import { getNow, setDemoNow, uid } from "./time";
import { scaleSubtasks } from "./subtasks";
import type { Ctx } from "./store";

export interface Deps {
  get(): AppState;
  set(fn: (s: AppState) => AppState): void;
  push(path: string): void;
}

const bg = (p: Promise<unknown>) => {
  p.catch(reportError);
};

/** 서버의 모든 데이터를 읽어 AppState 조각으로 변환 */
export async function fetchServerState(cur: AppState): Promise<Partial<AppState>> {
  const [dashR, listR, fxR, repR, meR] = await Promise.allSettled([
    call("GET", "/dashboard", undefined, { quiet: true }),
    call("GET", "/assignments", undefined, { quiet: true }),
    call("GET", "/fixed-events", undefined, { quiet: true }),
    call("GET", "/report", undefined, { quiet: true }),
    call("GET", "/me", undefined, { quiet: true }),
  ]);
  if (dashR.status === "rejected" && listR.status === "rejected") throw listR.reason;

  const dash: any = dashR.status === "fulfilled" ? dashR.value : null;
  if (dash?.now) setDemoNow(dash.now);
  const now = getNow();
  const nowIso = now.toISOString();

  // 과제 + 작업(tasks)
  const items = listR.status === "fulfilled" ? listOf(listR.value, "assignments") : listOf(dash, "assignments");
  const dashById: Record<string, any> = {};
  for (const d of listOf(dash, "assignments")) dashById[String(d.id)] = d;

  const assignments: Assignment[] = await Promise.all(
    items.map(async (item: any) => {
      let det: any = item;
      if (!item.tasks) {
        try {
          det = await call("GET", `/assignments/${item.id}`, undefined, { quiet: true });
        } catch {
          det = item;
        }
      }
      const base = det.assignment ?? det;
      const tasks: any[] = det.tasks ?? base.tasks ?? [];
      const dr = dashById[String(base.id ?? item.id)];
      return {
        id: String(base.id ?? item.id),
        title: base.title ?? item.title,
        description: base.description ?? undefined,
        sourceText: base.source_text ?? undefined,
        persona: personaFromMode(base.distribution_mode),
        dueAt: base.due_at ?? item.due_at,
        type: categoryFromServer(base.category ?? item.category),
        status: base.status ?? item.status,
        emergency: !!(dr?.emergency ?? base.emergency),
        subtasks: tasks.map(mapTask),
        plan: dr?.risk
          ? { freeMin: Number(dr.risk.spare_minutes ?? 0), unplacedMin: Number(dr.risk.unscheduled_minutes ?? 0), generatedAt: nowIso }
          : undefined,
      } as Assignment;
    }),
  );

  const serverRisks: Record<string, RiskResult> = {};
  for (const d of listOf(dash, "assignments")) if (d.risk) serverRisks[String(d.id)] = mapRisk(d.risk);

  // 블록 (-30일 ~ +75일)
  let slots: Slot[] = cur.slots;
  try {
    const start = new Date(now.getTime() - 30 * 86400000).toISOString();
    const end = new Date(now.getTime() + 75 * 86400000).toISOString();
    const b = await call("GET", `/blocks?start=${encodeURIComponent(start)}&end=${encodeURIComponent(end)}`, undefined, { quiet: true });
    slots = listOf(b, "blocks").map(mapBlock);
  } catch (e) {
    if (cur.slots.length === 0) throw e;
  }

  // 고정 일정: 매주 반복 -> unavailable, 하루짜리 -> fixedEvents
  const unavailable: UnavailableBlock[] = [];
  const fixedEvents: FixedEvent[] = [];
  if (fxR.status === "fulfilled") {
    const groups = new Map<string, UnavailableBlock>();
    for (const e of listOf(fxR.value, "events", "fixed_events")) {
      const kind = kindFromServer(e.kind);
      const st = hhmm(e.start_time);
      const en = hhmm(e.end_time);
      if (e.day_of_week != null && !e.date) {
        const key = `${e.title}|${kind}|${st}|${en}`;
        const g = groups.get(key);
        const day = dowFromServer(Number(e.day_of_week));
        if (g) {
          g.days.push(day);
          g.id += `,${e.id}`;
        } else groups.set(key, { id: String(e.id), label: e.title, days: [day], start: st, end: en, kind });
      } else if (e.date) {
        fixedEvents.push({ id: String(e.id), title: e.title, kind, start: `${e.date}T${st}:00+09:00`, end: `${e.date}T${en}:00+09:00` });
      }
    }
    unavailable.push(...groups.values());
  } else {
    unavailable.push(...cur.unavailable);
    fixedEvents.push(...cur.fixedEvents);
  }

  const corrections: Partial<Record<AssignmentType, number>> = {};
  if (repR.status === "fulfilled") {
    for (const r of listOf(repR.value, "report")) if (typeof r.k === "number") corrections[categoryFromServer(r.category)] = r.k;
  }

  const serverHome: ServerHome | null = dash?.today && dash?.week
    ? { today: dash.today, week: dash.week, unchecked: listOf(dash.unchecked_blocks), briefing: dash.briefing ?? null }
    : null;

  const out: Partial<AppState> = { assignments, slots, unavailable, fixedEvents, corrections, serverRisks, serverHome };

  // 이 기기에 프로필이 없고 서버에 유형이 있으면 임시 프로필을 만든다 (시연용 시드 사용자 등)
  const me: any = meR.status === "fulfilled" ? meR.value : null;
  if (!cur.profile && me?.type_primary) {
    out.profile = {
      nickname: me.name ?? "사용자",
      major: me.major ?? "",
      gender: me.gender ?? null,
      school: me.school ?? undefined,
      grade: me.grade ?? undefined,
      dailyHours: 3,
      preferredTime: "night",
      focusMinutes: 60,
      answers: { startTiming: 1, planKeeping: 1, revising: 1, preferredTime: 2, focus: 1 },
      primaryType: personaFromServer(me.type_primary),
      secondaryType: me.type_secondary ? personaFromServer(me.type_secondary) : undefined,
      typeSummary: me.explanation ?? me.type_label ?? "",
    };
  }
  return out;
}

/** 서버 분배 방식 -> 과제별 유형 (MODE_BY_PERSONA 의 반대). 없으면 사용자 유형을 따른다 */
function personaFromMode(m: string | null | undefined): Assignment["persona"] {
  const hit = (Object.entries(MODE_BY_PERSONA) as [NonNullable<Assignment["persona"]>, string][]).find(([, v]) => v === m);
  return hit?.[0];
}

/** 화면 프로필 -> PATCH /me 본문. 서버 필드명은 name (nickname 아님), 바뀐 값만 보낸다 */
function meBody(p: Partial<UserProfile>): Record<string, unknown> {
  const b: Record<string, unknown> = {};
  if (p.nickname !== undefined && p.nickname.trim()) b.name = p.nickname.trim();
  if (p.major !== undefined) b.major = p.major.trim() || null;
  if (p.school !== undefined) b.school = p.school.trim() || null;
  if (p.grade !== undefined) b.grade = p.grade ?? null;
  if (p.gender !== undefined) b.gender = p.gender ?? null;
  return b;
}

/** 서버 Proposal -> 화면용 Proposal */
function mapProposal(p: any, kind: Proposal["kind"], st: AppState, extra: { assignmentId?: string; message?: string } = {}): Proposal {
  const info = (taskId: unknown) => {
    for (const a of st.assignments) for (const s of a.subtasks) if (s.id === String(taskId)) return { a, s };
    return null;
  };
  const rb: Proposal["riskBefore"] = {};
  const ra: Proposal["riskAfter"] = {};
  for (const r of listOf(p?.risk_before)) rb[String(r.assignment_id)] = mapRisk(r);
  for (const r of listOf(p?.risk_after)) ra[String(r.assignment_id)] = mapRisk(r);
  // 한쪽에만 있는 과제는 반대쪽 값으로 채워 화면이 깨지지 않게 한다
  for (const id of Object.keys(rb)) if (!ra[id]) ra[id] = rb[id];
  for (const id of Object.keys(ra)) if (!rb[id]) rb[id] = ra[id];

  const unsched = new Map<string, number>();
  for (const u of listOf(p?.unscheduled)) {
    const aid = info(u.task_id)?.a.id ?? String(u.assignment_id ?? "");
    if (aid) unsched.set(aid, (unsched.get(aid) ?? 0) + Number(u.minutes ?? 0));
  }

  return {
    id: String(p?.id ?? uid("pr")),
    serverId: typeof p?.id === "number" ? p.id : Number(p?.id),
    kind,
    assignmentId: extra.assignmentId,
    message: extra.message,
    changes: listOf(p?.changes).map((c: any) => {
      const i = info(c.task_id);
      return {
        title: c.task_title ?? i?.s.title ?? "작업",
        assignmentTitle: i?.a.title ?? "",
        before: listOf(c.before).map(fmtItem),
        after: listOf(c.after).map(fmtItem),
        missed: st.slots.some((x) => x.subtaskId === String(c.task_id) && x.missed),
      };
    }),
    riskBefore: rb,
    riskAfter: ra,
    unscheduled: [...unsched.entries()].map(([assignmentId, minutes]) => ({
      assignmentId,
      title: st.assignments.find((a) => a.id === assignmentId)?.title ?? "",
      minutes,
    })),
    suggestEmergency: listOf(p?.suggest_emergency).map(String),
    next: { slots: [], assignments: [] },
  };
}

export function makeServer(d: Deps): Partial<Ctx> & { sync(): Promise<AppState> } {
  const merge = (patch: Partial<AppState>) => d.set((s) => ({ ...s, ...patch }));

  async function sync(): Promise<AppState> {
    const patch = await fetchServerState(d.get());
    merge(patch);
    return { ...d.get(), ...patch };
  }

  const taskIdOf = (s: { id: string }) => Number(s.id);

  async function patchTasks(before: Assignment | undefined, next: Assignment) {
    if (!before) return;
    for (const st of next.subtasks) {
      const old = before.subtasks.find((x) => x.id === st.id);
      if (old && old.estimateMin !== st.estimateMin) {
        await call("PATCH", `/tasks/${taskIdOf(st)}`, { est_minutes: round15(st.estimateMin) });
      }
    }
  }

  async function postFixed(body: Record<string, unknown>): Promise<any> {
    return call("POST", "/fixed-events", body);
  }

  async function proposeEmergency(assignmentId: string) {
    const r: any = await call("POST", `/assignments/${assignmentId}/emergency`, {});
    const cur = d.get();
    const target = cur.assignments.find((a) => a.id === assignmentId);
    const proposal = mapProposal(r.proposal, "emergency", cur, {
      assignmentId,
      message: r.message ?? "이것만 해도 제출은 돼요. 필수 작업만 남기고 나머지는 줄이거나 뺐어요.",
    });
    proposal.emergencyItems = listOf(r.tasks).map((t: any): EmergencyItem => {
      const old = target?.subtasks.find((x) => x.id === String(t.task_id));
      const before = old?.estimateMin ?? Number(t.est_minutes ?? 0);
      const after = t.reduced_minutes != null ? Number(t.reduced_minutes) : Number(t.est_minutes ?? before);
      return {
        title: t.title ?? old?.title ?? "작업",
        importance: after <= 0 ? "optional" : after < before ? "reducible" : "required",
        beforeMin: before,
        afterMin: Math.max(0, after),
      };
    });
    d.set((s) => ({ ...s, proposal }));
    d.push("/recovery");
  }

  return {
    sync,

    setProfile(p: UserProfile) {
      d.set((s) => ({ ...s, profile: p }));
      // 프로필은 서버에도 저장 (실패해도 앱은 계속 동작)
      call("PATCH", "/me", meBody(p), { quiet: true }).catch((e) => console.warn("PATCH /me", e));
    },
    updateProfile(patch: Partial<UserProfile>) {
      d.set((s) => (s.profile ? { ...s, profile: { ...s.profile, ...patch } } : s));
      const body = meBody(patch);
      if (Object.keys(body).length) call("PATCH", "/me", body, { quiet: true }).catch((e) => console.warn("PATCH /me", e));
    },

    async createDraft(input) {
      const { totalMin, persona, ...rest } = input;
      const created: any = await call("POST", "/assignments", {
        title: rest.title,
        description: rest.description || undefined,
        source_text: rest.sourceText || undefined,
        category: CATEGORY_TO_SERVER[rest.type],
        due_at: rest.dueAt,
        ...(persona ? { distribution_mode: MODE_BY_PERSONA[persona] } : {}),
      });
      const aid = String(created.assignment?.id ?? created.id);
      // 입력한 총 시간에 맞게 작업 시간 조정
      if (totalMin) {
        const tasks = listOf(created.tasks ?? created.assignment?.tasks).map(mapTask);
        const scaled = scaleSubtasks(tasks, totalMin);
        for (const t of scaled) {
          const old = tasks.find((x) => x.id === t.id);
          if (old && old.estimateMin !== t.estimateMin) await call("PATCH", `/tasks/${t.id}`, { est_minutes: round15(t.estimateMin) });
        }
      }
      await call("POST", "/plan", {});
      const st = await sync();
      const assignment = st.assignments.find((a) => a.id === aid);
      if (!assignment) throw new Error("만든 과제를 서버에서 찾지 못했어요.");
      d.set((s) => ({
        ...s,
        draft: {
          assignment,
          slots: st.slots.filter((x) => x.assignmentId === aid),
          stats: { [aid]: assignment.plan ?? { freeMin: 0, unplacedMin: 0 } },
          risk: st.serverRisks?.[aid],
        },
      }));
      return aid;
    },

    async regenerateDraft(a: Assignment) {
      const before = d.get().assignments.find((x) => x.id === a.id);
      await patchTasks(before, a);
      await call("POST", "/plan", {});
      const st = await sync();
      const fresh = st.assignments.find((x) => x.id === a.id) ?? a;
      d.set((s) => ({
        ...s,
        draft: {
          assignment: fresh,
          slots: st.slots.filter((x) => x.assignmentId === a.id),
          stats: { [a.id]: fresh.plan ?? { freeMin: 0, unplacedMin: 0 } },
          risk: st.serverRisks?.[a.id],
        },
      }));
    },

    confirmDraft() {
      d.set((s) => ({ ...s, draft: null }));
    },
    cancelDraft() {
      const dr = d.get().draft;
      d.set((s) => ({ ...s, draft: null }));
      if (dr) {
        bg(
          (async () => {
            await call("DELETE", `/assignments/${dr.assignment.id}`);
            await call("POST", "/plan", {}).catch(() => undefined);
            await sync();
          })(),
        );
      }
    },

    toggleSlot(id: string) {
      const slot = d.get().slots.find((x) => x.id === id);
      if (!slot || slot.done) return; // 서버에는 완료 취소가 없어요
      d.set((s) => ({ ...s, slots: s.slots.map((x) => (x.id === id ? { ...x, done: true, missed: false } : x)) }));
      bg(
        (async () => {
          await call("POST", `/blocks/${id}/done`, {});
          await sync();
        })(),
      );
    },

    async markMissed(id: string) {
      const p = await call("POST", `/blocks/${id}/missed`, {});
      const st = await sync();
      const proposal = mapProposal(p?.proposal ?? p, "missed", st);
      d.set((s) => ({ ...s, proposal }));
      d.push("/recovery");
    },

    async proposeReschedule() {
      const p = await call("POST", "/plan/propose", {});
      const proposal = mapProposal(p?.proposal ?? p, "reschedule", d.get());
      d.set((s) => ({ ...s, proposal }));
      d.push("/recovery");
    },

    proposeEmergency,

    async acceptProposal() {
      const p = d.get().proposal;
      if (!p) return;
      try {
        await call("POST", "/plan/accept", { proposal_id: p.serverId });
      } catch (e: any) {
        if (e?.status === 409) {
          d.set((s) => ({ ...s, proposal: null }));
          throw new Error("그 사이 일정이 바뀌어서 제안이 만료됐어요. 다시 제안을 받아 주세요.");
        }
        throw e;
      }
      d.set((s) => ({ ...s, proposal: null }));
      await sync();
    },
    async discardProposal() {
      const id = d.get().proposal?.serverId; // 상태를 비우기 전에 id 를 먼저 읽는다
      d.set((s) => ({ ...s, proposal: null }));
      if (id != null && Number.isFinite(id)) bg(call("POST", "/plan/discard", { proposal_id: id }, { quiet: true }));
    },

    async submitFeedback(assignmentId: string, kind: FeedbackKind): Promise<FeedbackResult | null> {
      const r: any = await call("POST", "/feedback", { assignment_id: Number(assignmentId), feedback: kind });
      const result: FeedbackResult = {
        kind,
        message: r.message ?? "",
        beforeMin: Number(r.daily_max_minutes_before ?? 0),
        afterMin: Number(r.daily_max_minutes ?? 0),
      };
      d.set((s) => ({ ...s, feedback: { ...s.feedback, [assignmentId]: result } }));
      sync().catch(() => undefined);
      return result;
    },

    async addUnavailable(b: Omit<UnavailableBlock, "id">, opts?: { propose?: boolean }) {
      let proposal: any = null;
      for (const day of b.days) {
        const r: any = await postFixed({
          title: b.label,
          kind: kindToServer(b.kind),
          day_of_week: dowToServer(day),
          start_time: b.start,
          end_time: b.end,
        });
        if (r?.proposal) proposal = r.proposal;
      }
      const st = await sync();
      if (opts?.propose && proposal) {
        d.set((s) => ({ ...s, proposal: mapProposal(proposal, "reschedule", st) }));
        d.push("/recovery");
      }
    },
    async addFixedEvent(e: Omit<FixedEvent, "id">, opts?: { propose?: boolean }) {
      const s0 = new Date(e.start);
      const e0 = new Date(e.end);
      const p2 = (n: number) => String(n).padStart(2, "0");
      const r: any = await postFixed({
        title: e.title,
        kind: kindToServer(e.kind),
        date: `${s0.getFullYear()}-${p2(s0.getMonth() + 1)}-${p2(s0.getDate())}`,
        start_time: `${p2(s0.getHours())}:${p2(s0.getMinutes())}`,
        end_time: `${p2(e0.getHours())}:${p2(e0.getMinutes())}`,
      });
      const st = await sync();
      if (opts?.propose && r?.proposal) {
        d.set((s) => ({ ...s, proposal: mapProposal(r.proposal, "reschedule", st) }));
        d.push("/recovery");
      }
    },
    removeUnavailable(id: string) {
      d.set((s) => ({ ...s, unavailable: s.unavailable.filter((x) => x.id !== id) }));
      bg(
        (async () => {
          for (const one of id.split(",")) await call("DELETE", `/fixed-events/${one}`);
          await sync();
        })(),
      );
    },
    deleteAssignment(id: string) {
      d.set((s) => ({
        ...s,
        assignments: s.assignments.filter((a) => a.id !== id),
        slots: s.slots.filter((x) => x.assignmentId !== id),
      }));
      bg(
        (async () => {
          await call("DELETE", `/assignments/${id}`);
          await sync();
        })(),
      );
    },

    async reschedule() {
      await call("POST", "/plan", {});
      await sync();
    },
    async applyEmergency(assignmentId: string) {
      await proposeEmergency(assignmentId);
    },

    loadSeed() {
      bg(
        (async () => {
          await call("POST", "/demo/reset", {}, DEMO_TOKEN ? { headers: { "x-demo-token": DEMO_TOKEN } } : {});
          await sync();
        })(),
      );
    },
    reset() {
      d.set(() => ({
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
        serverRisks: {},
        serverHome: null,
      }));
    },
  };
}
