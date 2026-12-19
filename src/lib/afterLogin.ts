import { call } from "./backend";
import { clearLocalState } from "./auth";
import { setForceMock } from "./api";

/**
 * 로그인 직후: 이전 계정 화면 데이터를 지우고, 서버에 작업 유형이 있으면 홈, 없으면 온보딩으로.
 * 페이지를 새로 불러와 store 가 새 계정 데이터로 다시 시작하게 한다.
 */
export async function goAfterLogin(): Promise<void> {
  clearLocalState();
  setForceMock(false);
  let hasType = false;
  try {
    const me: { type_primary?: string | null } = await call("GET", "/me");
    hasType = !!me?.type_primary;
  } catch {
    /* 서버가 깨어나는 중이면 온보딩부터 */
  }
  window.location.href = hasType ? "/home" : "/onboarding/profile";
}
