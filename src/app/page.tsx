"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/lib/store";
import { USE_MOCK } from "@/lib/api";
import { AUTH_ENABLED, hasSession } from "@/lib/auth";

// 앱 실행 -> 로그인했나? -> 최초 사용자? (플로우차트 최상단 분기)
export default function Entry() {
  const { ready, state } = useApp();
  const router = useRouter();
  useEffect(() => {
    if (!ready) return;
    (async () => {
      if (AUTH_ENABLED && !USE_MOCK && !(await hasSession())) return router.replace("/onboarding");
      router.replace(state.profile ? "/home" : "/onboarding");
    })();
  }, [ready, state.profile, router]);
  return <main className="app muted">불러오는 중…</main>;
}
