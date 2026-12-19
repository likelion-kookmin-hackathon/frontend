import type { Slot } from "@/types";
import { dayKey, slotMinutes } from "./time";

const DAY_NAMES = ["일", "월", "화", "수", "목", "금", "토"];
export const WEEK_LABELS = ["월", "화", "수", "목", "금", "토", "일"];

/** 그 주 월요일 00:00 */
export function startOfWeek(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
}

/** 월~일 7일 */
export function weekDays(d: Date): Date[] {
  const s = startOfWeek(d);
  return Array.from({ length: 7 }, (_, i) => {
    const x = new Date(s);
    x.setDate(s.getDate() + i);
    return x;
  });
}

/** "12월 3주차" (월요일 시작 기준) */
export function weekOfMonthLabel(d: Date): string {
  const first = new Date(d.getFullYear(), d.getMonth(), 1);
  const offset = (first.getDay() + 6) % 7;
  return `${d.getMonth() + 1}월 ${Math.ceil((d.getDate() + offset) / 7)}주차`;
}

/** "12월 19일 토요일" */
export function longDate(d: Date): string {
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${DAY_NAMES[d.getDay()]}요일`;
}

/** 완료한 작업 시간(분)을 요일(월~일)별로 합산 */
export function doneMinutesByDay(slots: Slot[], weekStart: Date): number[] {
  const keys = Array.from({ length: 7 }, (_, i) => {
    const x = new Date(weekStart);
    x.setDate(weekStart.getDate() + i);
    return dayKey(x);
  });
  const out = [0, 0, 0, 0, 0, 0, 0];
  for (const s of slots) {
    if (!s.done) continue;
    const i = keys.indexOf(dayKey(new Date(s.start)));
    if (i >= 0) out[i] += slotMinutes(s);
  }
  return out;
}
