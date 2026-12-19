/** 기기에만 저장하는 앱 설정 (서버 저장 없음, 시연용) */
const KEY = "remind:prefs";

export interface Prefs {
  deadlineAlert: boolean; // 마감 알림 받기
  darkMode: boolean;
}
const DEFAULT: Prefs = { deadlineAlert: true, darkMode: false };

export function loadPrefs(): Prefs {
  try {
    return { ...DEFAULT, ...JSON.parse(window.localStorage.getItem(KEY) ?? "{}") };
  } catch {
    return DEFAULT;
  }
}
export function savePrefs(p: Partial<Prefs>): Prefs {
  const next = { ...loadPrefs(), ...p };
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* 무시 */
  }
  return next;
}
