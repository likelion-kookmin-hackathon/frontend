"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/lib/store";

/** 프로필(온보딩 완료)이 없으면 온보딩으로 보낸다. 서버에서 아직 확인하지 못했으면(불러오기 실패) 보내지 않는다 */
export function useRequireProfile() {
  const app = useApp();
  const router = useRouter();
  useEffect(() => {
    if (app.ready && !app.state.profile && !app.loadError) router.replace("/onboarding");
  }, [app.ready, app.state.profile, app.loadError, router]);
  return app;
}
