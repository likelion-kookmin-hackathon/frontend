"use client";
import { useEffect, useState } from "react";
import { hasSession } from "@/lib/auth";
import { goAfterLogin } from "@/lib/afterLogin";

/** Google 로그인에서 돌아오는 곳. Supabase 가 주소의 code 를 세션으로 바꾼 뒤 다음 화면으로 보낸다 */
export default function AuthCallback() {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    hasSession()
      .then((ok) => (ok ? goAfterLogin() : setFailed(true)))
      .catch(() => setFailed(true));
  }, []);
  return (
    <main className="app onb">
      {failed ? (
        <>
          <p className="error">로그인하지 못했어요. 다시 시도해 주세요.</p>
          <a className="onb-cta" href="/onboarding" style={{ textAlign: "center" }}>로그인 화면으로</a>
        </>
      ) : (
        <p className="muted">로그인하는 중…</p>
      )}
    </main>
  );
}
