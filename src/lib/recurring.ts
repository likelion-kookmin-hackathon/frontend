import type { FixedEvent, UnavailableBlock } from "@/types";

export const DAY_LABELS = ["일", "월", "화", "수", "목", "금", "토"];
export const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0]; // 월요일부터 표시

/** [1,3,5] -> "월·수·금", 전부 -> "매일" */
export function daysLabel(days: number[]): string {
  if (days.length === 7) return "매일";
  return DAY_ORDER.filter((d) => days.includes(d))
    .map((d) => DAY_LABELS[d])
    .join("·");
}

/** 반복 불가용 시간을 from~to 사이의 구체적인 고정 일정으로 펼친다 */
export function expandUnavailable(
  blocks: UnavailableBlock[] | undefined,
  from: Date,
  to: Date,
): FixedEvent[] {
  if (!blocks || blocks.length === 0) return [];
  const out: FixedEvent[] = [];
  const day = new Date(from);
  day.setHours(0, 0, 0, 0);
  while (day.getTime() <= to.getTime()) {
    for (const b of blocks) {
      if (!b.days.includes(day.getDay())) continue;
      const [sh, sm] = b.start.split(":").map(Number);
      const [eh, em] = b.end.split(":").map(Number);
      const s = new Date(day);
      s.setHours(sh, sm, 0, 0);
      const e = new Date(day);
      e.setHours(eh, em, 0, 0);
      if (e.getTime() <= s.getTime()) e.setDate(e.getDate() + 1);
      out.push({ id: `${b.id}@${s.getTime()}`, title: b.label, start: s.toISOString(), end: e.toISOString(), kind: b.kind });
    }
    day.setDate(day.getDate() + 1);
  }
  return out;
}

/** 개별 고정 일정 + 반복 불가용 시간(펼친 것) */
export function allFixedEvents(
  state: { fixedEvents: FixedEvent[]; unavailable?: UnavailableBlock[] },
  from: Date,
  to: Date,
): FixedEvent[] {
  return [...state.fixedEvents, ...expandUnavailable(state.unavailable, from, to)];
}

export function defaultSleepBlock(id: string): UnavailableBlock {
  return { id, label: "수면", days: [0, 1, 2, 3, 4, 5, 6], start: "00:30", end: "08:00", kind: "etc" };
}
