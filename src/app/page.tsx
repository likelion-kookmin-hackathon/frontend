"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/lib/store";

// 앱 실행 -> 최초 사용자? (플로우차트 최상단 분기)
export default function Entry() {
  const { ready, state } = useApp();
  const router = useRouter();
  useEffect(() => {
    if (!ready) return;
    router.replace(state.profile ? "/home" : "/onboarding");
  }, [ready, state.profile, router]);
  return <main className="app muted">불러오는 중…</main>;
}
