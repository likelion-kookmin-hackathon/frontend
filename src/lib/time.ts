// 시간/날짜 유틸. 데모용 "현재 시각" 고정 기능 포함 (마이페이지에서 설정)
const DEMO_KEY = "deadline-nav:demoNow";

export function getNow(): Date {
  if (typeof window !== "undefined") {
    const v = window.localStorage.getItem(DEMO_KEY);
    if (v) {
      const d = new Date(v);
      if (!isNaN(d.getTime())) return d;
    }
  }
  return new Date();
}

export function getDemoNow(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(DEMO_KEY);
}

export function setDemoNow(iso: string | null) {
  if (iso) window.localStorage.setItem(DEMO_KEY, iso);
  else window.localStorage.removeItem(DEMO_KEY);
}

const pad = (n: number) => String(n).padStart(2, "0");

/** "2026-12-21" (로컬 기준) */
export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const WEEK = ["일", "월", "화", "수", "목", "금", "토"];

/** "12/21(월)" */
export function fmtDate(d: Date | string): string {
  const x = typeof d === "string" ? new Date(d) : d;
  return `${x.getMonth() + 1}/${x.getDate()}(${WEEK[x.getDay()]})`;
}

/** "19:30" */
export function fmtTime(d: Date | string): string {
  const x = typeof d === "string" ? new Date(d) : d;
  return `${pad(x.getHours())}:${pad(x.getMinutes())}`;
}

/** 분 -> "2시간 30분" */
export function fmtMin(min: number): string {
  const m = Math.round(min);
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h && r) return `${h}시간 ${r}분`;
  if (h) return `${h}시간`;
  return `${r}분`;
}

/** D-day 숫자 (마감일 - 오늘, 날짜 기준). 0이면 D-Day, 음수면 지남 */
export function dDay(due: string | Date, now: Date): number {
  const a = new Date(typeof due === "string" ? due : due.getTime());
  const b = new Date(now.getTime());
  a.setHours(0, 0, 0, 0);
  b.setHours(0, 0, 0, 0);
  return Math.round((a.getTime() - b.getTime()) / 86400000);
}

export function dDayLabel(n: number): string {
  if (n === 0) return "D-Day";
  return n > 0 ? `D-${n}` : `D+${-n}`;
}

/** <input type="datetime-local"> 값 형식 */
export function toLocalInput(d: Date): string {
  return `${dayKey(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function slotMinutes(s: { start: string; end: string }): number {
  return (new Date(s.end).getTime() - new Date(s.start).getTime()) / 60000;
}

let counter = 0;
export function uid(prefix: string): string {
  counter += 1;
  return `${prefix}_${Date.now().toString(36)}${counter.toString(36)}${Math.random().toString(36).slice(2, 5)}`;
}
