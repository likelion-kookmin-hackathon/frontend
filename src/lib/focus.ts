/**
 * 집중 타이머 설정·진행 계산 (서버 저장 없음, 시연용).
 * 설정 시트(TimerSheet)에서 고른 값을 sessionStorage 에 넣고 /focus 화면이 읽는다.
 */
export type FocusBg = "campfire" | "library" | "cafe" | "rain";

export interface FocusSettings {
  assignmentTitle: string;
  taskTitle: string;
  assignmentId?: string;
  focusMin: number;
  breakMin: number;
  rounds: number;
  background: FocusBg;
  sound: boolean; // 배경 소리
  dnd: boolean; // 방해 금지
}

const KEY = "remind:focus";

export function saveFocus(s: FocusSettings) {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* 무시 */
  }
}
export function loadFocus(): FocusSettings | null {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as FocusSettings) : null;
  } catch {
    return null;
  }
}

/** 총 시간 (분): 집중 × 반복 + 휴식 × (반복 - 1). 마지막 집중 뒤에는 쉬지 않는다 */
export function totalMinutes(s: Pick<FocusSettings, "focusMin" | "breakMin" | "rounds">): number {
  return s.focusMin * s.rounds + s.breakMin * Math.max(0, s.rounds - 1);
}

export function fmtDuration(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (!h) return `${m}분`;
  return m ? `${h}시간 ${m}분` : `${h}시간`;
}

/** 초 → "24:55" */
export function mmss(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export interface Phase {
  kind: "focus" | "break" | "done";
  round: number; // 1부터
  lengthSec: number;
  remainSec: number;
}

/** 시작 후 지난 초로 지금 단계 계산: 집중1 → 휴식1 → 집중2 → … → 집중N → 끝 */
export function phaseAt(s: FocusSettings, elapsedSec: number): Phase {
  let t = elapsedSec;
  for (let r = 1; r <= s.rounds; r++) {
    const f = s.focusMin * 60;
    if (t < f) return { kind: "focus", round: r, lengthSec: f, remainSec: f - t };
    t -= f;
    if (r === s.rounds) break;
    const b = s.breakMin * 60;
    if (t < b) return { kind: "break", round: r, lengthSec: b, remainSec: b - t };
    t -= b;
  }
  return { kind: "done", round: s.rounds, lengthSec: 0, remainSec: 0 };
}

/** 지금까지 집중한 초 (휴식 제외) */
export function focusedSec(s: FocusSettings, elapsedSec: number): number {
  let t = elapsedSec;
  let sum = 0;
  for (let r = 1; r <= s.rounds && t > 0; r++) {
    const f = s.focusMin * 60;
    sum += Math.min(t, f);
    t -= f;
    if (r < s.rounds) t -= s.breakMin * 60;
  }
  return sum;
}

/** 유형별 추천 집중 시간: 프로필의 한 번에 집중하는 시간(30/60/120분)에 가까운 선택지 */
export function recommendedFocus(focusMinutes: number | undefined): 25 | 50 | 90 {
  if (!focusMinutes || focusMinutes <= 30) return 25;
  if (focusMinutes <= 60) return 50;
  return 90;
}
