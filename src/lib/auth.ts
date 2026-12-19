/**
 * 로그인 (Supabase Auth).
 * - 이메일/비밀번호, Google 로그인 모두 Supabase 가 처리하고, 받은 access token 을
 *   백엔드 요청마다 Authorization: Bearer 로 붙인다. (backend.ts 의 call)
 * - 시연용 테스트 계정은 백엔드 DEMO_ACCOUNT_EMAIL 로 데모 사용자(시드 데이터, 12/14 18:00)와 연결된다.
 * - 환경변수가 없으면 AUTH_ENABLED=false: 토큰 없이 부르면 백엔드는 데모 사용자로 동작한다.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY; // 공개용(publishable) 키. 비밀 키를 넣지 말 것

export const AUTH_ENABLED = !!(URL && ANON_KEY);

/** 서버 모드 화면 상태 저장 키 (store.tsx 와 같은 값). 계정이 바뀌면 지운다 */
const SERVER_STATE_KEY = "deadline-nav:state:server";

let client: SupabaseClient | null = null;
export function supabase(): SupabaseClient | null {
  if (!AUTH_ENABLED || typeof window === "undefined") return null;
  client ??= createClient(URL!, ANON_KEY!, {
    auth: { flowType: "pkce", persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });
  return client;
}

/** 지금 로그인한 사용자의 access token. 로그인 전이면 null */
export async function getAccessToken(): Promise<string | null> {
  const sb = supabase();
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  return data.session?.access_token ?? null;
}

export async function hasSession(): Promise<boolean> {
  return (await getAccessToken()) !== null;
}

/** 이메일 로그인. 실패하면 화면에 보여 줄 문장을 던진다 */
export async function signInWithEmail(email: string, password: string): Promise<void> {
  const sb = supabase();
  if (!sb) throw new Error("로그인 설정이 아직 안 됐어요.");
  const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
  if (error) {
    if (/invalid login credentials/i.test(error.message)) throw new Error("이메일 또는 비밀번호가 맞지 않아요.");
    if (/email not confirmed/i.test(error.message)) throw new Error("이메일 인증이 안 된 계정이에요.");
    throw new Error("로그인하지 못했어요. 잠시 뒤 다시 시도해 주세요.");
  }
}

/** Google 로그인: 구글 화면으로 이동했다가 /auth/callback 으로 돌아온다 */
export async function signInWithGoogle(): Promise<void> {
  const sb = supabase();
  if (!sb) throw new Error("로그인 설정이 아직 안 됐어요.");
  const { error } = await sb.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${window.location.origin}/auth/callback` },
  });
  if (error) throw new Error("Google 로그인을 시작하지 못했어요.");
}

/** 다른 계정의 화면 데이터가 남지 않게 지운다 */
export function clearLocalState() {
  try {
    window.localStorage.removeItem(SERVER_STATE_KEY);
    window.localStorage.removeItem("remind:forceMock");
  } catch {
    /* 무시 */
  }
}

/** 이 기기에서 로그아웃. 'local' 은 네트워크와 상관없이 세션을 먼저 지운다 (서버가 느려도 로그아웃은 된다) */
export async function signOut(): Promise<void> {
  try {
    await supabase()?.auth.signOut({ scope: "local" });
  } catch {
    /* 서버 토큰 폐기 실패는 무시 */
  } finally {
    clearLocalState();
  }
}

/** 로그인한 계정 정보 (마이페이지 '계정' 표시용) */
export async function getAccount(): Promise<{ email: string | null; provider: string } | null> {
  const sb = supabase();
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  const u = data.session?.user;
  if (!u) return null;
  return { email: u.email ?? null, provider: String(u.app_metadata?.provider ?? "email") };
}
