"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/lib/store";

/** 프로필(온보딩 완료)이 없으면 온보딩으로 보낸다 */
export function useRequireProfile() {
  const app = useApp();
  const router = useRouter();
  useEffect(() => {
    if (app.ready && !app.state.profile) router.replace("/onboarding");
  }, [app.ready, app.state.profile, router]);
  return app;
}
