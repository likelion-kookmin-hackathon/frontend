import type {
  Assignment,
  FixedEvent,
  PersonaType,
  PreferredTime,
  ScheduleRequest,
  ScheduleResponse,
  Slot,
  UserProfile,
} from "@/types";
import { dayKey } from "./time";

/**
 * 마감일 역산 플래닝 (C-01~C-03) - 프론트용 구현 (목 모드가 사용).
 * 백엔드가 같은 역할을 하면 lib/api.ts 에서 HTTP 호출로 교체됨. 로직 참고용으로도 유지.
 *
 * 방식: 15분 단위 칸(Unit)을 만들고, 마감이 빠른 과제부터(EDF) 칸을 채운다.
 *  - 하루 작업량 상한(dailyHours × loadFactor), 고정 일정은 제외
 *  - 선호 시간대를 먼저 쓰고, 모자라면 전체 시간대 → 버퍼 구간 순으로 확장
 *  - 유형별 분배: planner 균등 / crammer 중간 마감 + 후반 집중 / perfectionist 수정 시간 확보 / procrastinator 첫 미션
 */

export const UNIT_MIN = 15;
const UNIT_MS = UNIT_MIN * 60000;
// 마감 전 버퍼(시간). 기능명세서 §7.3: 1일 / 0.5일 / 1일 / 1.5일
const BUFFER_H: Record<PersonaType, number> = {
  planner: 24,
  crammer: 12,
  perfectionist: 24,
  procrastinator: 36,
};
const PREF_RANGE: Record<PreferredTime, [number, number]> = {
  morning: [8, 12],
  afternoon: [12, 18],
  night: [19, 24],
  dawn: [0, 5],
};

interface Unit {
  t: number;
  day: string;
  pref: boolean;
}
interface WorkItem {
  subtaskId: string;
  title: string;
  units: number;
}
interface Group {
  items: WorkItem[];
  dir: "fwd" | "bwd";
  until?: number;
}
interface State {
  used: Set<number>;
  dayCount: Map<string, number>;
}

const clone = (s: State): State => ({ used: new Set(s.used), dayCount: new Map(s.dayCount) });
const ceilUnit = (ms: number) => Math.ceil(ms / UNIT_MS) * UNIT_MS;

export function dayCapUnits(profile: UserProfile, loadFactor = 1): number {
  return Math.max(2, Math.round(profile.dailyHours * (60 / UNIT_MIN) * loadFactor));
}

type Interval = [number, number];
const toInterval = (e: { start: string; end: string }): Interval => [
  new Date(e.start).getTime(),
  new Date(e.end).getTime(),
];

/** from~to 사이 사용 가능한 칸 목록 (고정 일정·이미 점유된 시간 제외) */
export function buildUnits(
  from: number,
  to: number,
  profile: UserProfile,
  busy: Interval[],
): Unit[] {
  const [pa, pb] = PREF_RANGE[profile.preferredTime];
  const out: Unit[] = [];
  for (let t = ceilUnit(from); t + UNIT_MS <= to; t += UNIT_MS) {
    const d = new Date(t);
    const h = d.getHours() + d.getMinutes() / 60;
    const inPref = h >= pa && h < pb;
    if (!inPref && !(h >= 8 && h < 24)) continue;
    if (busy.some(([s, e]) => t < e && t + UNIT_MS > s)) continue;
    out.push({ t, day: dayKey(d), pref: inPref });
  }
  return out;
}

function placeGroup(
  g: Group,
  cands: Unit[],
  st: State,
  cap: number,
  quota: number | null,
  minT: number,
) {
  let list = cands.filter((u) => u.t > minT && (g.until == null || u.t < g.until));
  if (g.dir === "bwd") list = list.slice().reverse();
  const items = g.dir === "bwd" ? g.items.slice().reverse() : g.items;
  const dayAssign = new Map<string, number>();
  const placements: { item: WorkItem; ts: number[] }[] = [];
  let p = 0;
  let unplaced = 0;
  let lastT = minT;
  for (const item of items) {
    const ts: number[] = [];
    let need = item.units;
    while (need > 0 && p < list.length) {
      const u = list[p++];
      if (st.used.has(u.t)) continue;
      if ((st.dayCount.get(u.day) ?? 0) >= cap) continue;
      if (quota != null && (dayAssign.get(u.day) ?? 0) >= quota) continue;
      st.used.add(u.t);
      st.dayCount.set(u.day, (st.dayCount.get(u.day) ?? 0) + 1);
      dayAssign.set(u.day, (dayAssign.get(u.day) ?? 0) + 1);
      ts.push(u.t);
      lastT = Math.max(lastT, u.t);
      need -= 1;
    }
    unplaced += need;
    placements.push({ item, ts });
  }
  return { placements, unplaced, lastT };
}

function buildItems(
  a: Assignment,
  persona: PersonaType,
  doneMinBySub: Map<string, number>,
): WorkItem[] {
  const items: WorkItem[] = [];
  for (const s of a.subtasks) {
    if (s.dropped) continue;
    const remain = Math.max(0, s.estimateMin - (doneMinBySub.get(s.id) ?? 0));
    const units = Math.ceil(remain / UNIT_MIN);
    if (units > 0) items.push({ subtaskId: s.id, title: s.title, units });
  }
  if (persona === "procrastinator" && items.length && items[0].units >= 2) {
    // 첫 작업을 15분 "첫 미션"으로 쪼갬
    const first = items[0];
    items.splice(
      0,
      1,
      { subtaskId: first.subtaskId, title: `첫 미션 · ${first.title}`, units: 1 },
      { subtaskId: first.subtaskId, title: first.title, units: first.units - 1 },
    );
  }
  return items;
}

function toSlots(
  a: Assignment,
  placements: { item: WorkItem; ts: number[] }[],
  maxChunkUnits: number,
): Slot[] {
  const slots: Slot[] = [];
  for (const { item, ts } of placements) {
    const sorted = ts.slice().sort((x, y) => x - y);
    let runStart = -1;
    let runLen = 0;
    const flush = () => {
      if (runLen === 0) return;
      slots.push({
        id: `slot_${a.id}_${item.subtaskId}_${runStart}`,
        assignmentId: a.id,
        subtaskId: item.subtaskId,
        title: item.title,
        start: new Date(runStart).toISOString(),
        end: new Date(runStart + runLen * UNIT_MS).toISOString(),
        done: false,
        missed: false,
      });
      runLen = 0;
    };
    for (const t of sorted) {
      if (runLen > 0 && t === runStart + runLen * UNIT_MS && runLen < maxChunkUnits) {
        runLen += 1;
      } else {
        flush();
        runStart = t;
        runLen = 1;
      }
    }
    flush();
  }
  return slots;
}

/** 일정 생성 / 재조정 (done·missed 조각은 유지, 나머지를 새로 배치) */
export function generateSchedule(req: ScheduleRequest): ScheduleResponse {
  const { profile, assignments, doneSlots, fixedEvents } = req;
  const loadFactor = req.loadFactor ?? 1;
  const now = new Date(req.now).getTime();
  const cap = dayCapUnits(profile, loadFactor);

  const busy: Interval[] = [...fixedEvents.map(toInterval), ...doneSlots.map(toInterval)];
  const maxDue = Math.max(now, ...assignments.map((a) => new Date(a.dueAt).getTime()));
  const horizon = Math.min(maxDue, now + 60 * 86400000);
  const units = buildUnits(now, horizon, profile, busy);

  const st: State = { used: new Set(), dayCount: new Map() };
  for (const s of doneSlots) {
    const d = new Date(s.start);
    st.dayCount.set(dayKey(d), (st.dayCount.get(dayKey(d)) ?? 0) + slotUnits(s));
  }

  const doneMin = new Map<string, number>();
  for (const s of doneSlots) {
    if (s.done) doneMin.set(s.subtaskId, (doneMin.get(s.subtaskId) ?? 0) + (new Date(s.end).getTime() - new Date(s.start).getTime()) / 60000);
  }

  const sorted = assignments.slice().sort((x, y) => new Date(x.dueAt).getTime() - new Date(y.dueAt).getTime());
  const slots: Slot[] = [];
  const stats: ScheduleResponse["stats"] = {};
  const maxFocusUnits = profile.focusMinutes / UNIT_MIN;

  for (const a of sorted) {
    const persona = a.persona ?? profile.primaryType;
    const due = new Date(a.dueAt).getTime();
    const bufferTarget = due - BUFFER_H[persona] * 3600000;
    const target = bufferTarget > now ? bufferTarget : due;
    const items = buildItems(a, persona, doneMin);
    const chunk = persona === "perfectionist" ? Math.min(maxFocusUnits, 6) : maxFocusUnits;

    // 유형별 그룹 구성
    const makeGroups = (tgt: number): Group[] => {
      if (persona === "crammer" && items.length > 1) {
        const mid = now + (tgt - now) / 2;
        const half = Math.ceil(items.length / 2);
        return [
          { items: items.slice(0, half), dir: "fwd", until: mid },
          { items: items.slice(half), dir: "bwd", until: tgt },
        ];
      }
      if (persona === "perfectionist" && items.length) {
        const total = items.reduce((n, i) => n + i.units, 0);
        const revision: WorkItem = {
          subtaskId: "revision",
          title: "수정·점검 (전용 시간)",
          units: Math.max(2, Math.ceil(total * 0.2)),
        };
        return [
          { items, dir: "fwd", until: tgt },
          { items: [revision], dir: "bwd", until: tgt },
        ];
      }
      return [{ items, dir: "fwd", until: tgt }];
    };

    const within = (tgt: number) => units.filter((u) => u.t + UNIT_MS <= tgt);
    const totalUnits = items.reduce((n, i) => n + i.units, 0);
    const prefCands = within(target).filter((u) => u.pref);
    const days = Math.max(1, new Set(prefCands.map((u) => u.day)).size);
    const quota = persona === "planner" ? Math.ceil(totalUnits / days) : null;

    const attempts: { cands: Unit[]; quota: number | null; tgt: number }[] = [
      { cands: prefCands, quota, tgt: target },
      { cands: within(target), quota, tgt: target },
      { cands: within(target), quota: null, tgt: target },
      { cands: within(due), quota: null, tgt: due }, // 버퍼를 써서라도 배치
    ];

    let best: { st: State; placements: { item: WorkItem; ts: number[] }[]; unplaced: number } | null = null;
    for (const at of attempts) {
      const trial = clone(st);
      const all: { item: WorkItem; ts: number[] }[] = [];
      let un = 0;
      let minT = 0;
      for (const g of makeGroups(at.tgt)) {
        const r = placeGroup(g, at.cands, trial, cap, at.quota, minT);
        all.push(...r.placements);
        un += r.unplaced;
        if (r.placements.some((p) => p.ts.length)) minT = r.lastT;
      }
      if (!best || un < best.unplaced) best = { st: trial, placements: all, unplaced: un };
      if (un === 0) break;
    }

    if (best) {
      st.used = best.st.used;
      st.dayCount = best.st.dayCount;
      slots.push(...toSlots(a, best.placements, chunk));
      stats[a.id] = { freeMin: 0, unplacedMin: best.unplaced * UNIT_MIN };
    } else {
      stats[a.id] = { freeMin: 0, unplacedMin: totalUnits * UNIT_MIN };
    }
  }

  // 남은 여유 시간 (다른 과제와의 경쟁 반영: 앞서 배치된 칸은 제외)
  for (const a of assignments) {
    const dueMs = new Date(a.dueAt).getTime();
    stats[a.id].freeMin = freeUnitsBefore(units, st, cap, dueMs) * UNIT_MIN;
  }

  slots.sort((x, y) => new Date(x.start).getTime() - new Date(y.start).getTime());
  return { slots, stats };
}

function slotUnits(s: { start: string; end: string }): number {
  return Math.round((new Date(s.end).getTime() - new Date(s.start).getTime()) / UNIT_MS);
}

function freeUnitsBefore(units: Unit[], st: State, cap: number, dueMs: number): number {
  const perDay = new Map<string, number>();
  for (const u of units) {
    if (u.t + UNIT_MS > dueMs || st.used.has(u.t)) continue;
    perDay.set(u.day, (perDay.get(u.day) ?? 0) + 1);
  }
  let total = 0;
  for (const [day, n] of perDay) total += Math.min(n, Math.max(0, cap - (st.dayCount.get(day) ?? 0)));
  return total;
}

/**
 * 현재 상태 기준 남은 여유 시간(분). 위험도 계산(④)에서 매번 호출.
 * 고정 일정과 이미 배치된 모든 조각(완료/못 함 포함)을 점유로 보고, 하루 상한을 반영한다.
 */
export function freeCapacityMin(
  profile: UserProfile,
  fixedEvents: FixedEvent[],
  slots: Slot[],
  dueIso: string,
  nowMs: number,
  loadFactor = 1,
): number {
  const dueMs = new Date(dueIso).getTime();
  if (dueMs <= nowMs) return 0;
  const busy: Interval[] = [...fixedEvents.map(toInterval), ...slots.map(toInterval)];
  const units = buildUnits(nowMs, dueMs, profile, busy);
  const dayCount = new Map<string, number>();
  for (const s of slots) {
    const k = dayKey(new Date(s.start));
    dayCount.set(k, (dayCount.get(k) ?? 0) + slotUnits(s));
  }
  return freeUnitsBefore(units, { used: new Set(), dayCount }, dayCapUnits(profile, loadFactor), dueMs) * UNIT_MIN;
}
