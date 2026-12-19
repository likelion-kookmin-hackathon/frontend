"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/lib/store";
import { USE_MOCK } from "@/lib/api";
import { AUTH_ENABLED, hasSession } from "@/lib/auth";

const SPLASH_MS = 1200; // 스플래시를 최소한 이만큼 보여 준다

// 앱 실행 -> 스플래시 -> 로그인했나? -> 최초 사용자? (플로우차트 최상단 분기)
export default function Entry() {
  const { ready, state } = useApp();
  const router = useRouter();
  useEffect(() => {
    if (!ready) return;
    const shown = Date.now();
    (async () => {
      const dest = AUTH_ENABLED && !USE_MOCK && !(await hasSession()) ? "/onboarding" : state.profile ? "/home" : "/onboarding";
      const wait = SPLASH_MS - (Date.now() - shown);
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      router.replace(dest);
    })();
  }, [ready, state.profile, router]);
  return (
    <main className="splash" aria-label="Re:mind">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/splash.png" alt="Re:mind" width={120} height={120} />
    </main>
  );
}
