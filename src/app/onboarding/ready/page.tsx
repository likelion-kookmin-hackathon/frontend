"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useRequireProfile } from "@/components/useRequireProfile";
import Toggle from "@/components/Toggle";
import Icon from "@/components/Icon";
import { loadPrefs, savePrefs } from "@/lib/prefs";

/** 온보딩 완료 (피그마 '다시 짜기 확정'): 마감 알림 설정 → 첫 과제 만들기 */
export default function Ready() {
  const app = useRequireProfile();
  const router = useRouter();
  const p = app.state.profile;
  const [alert, setAlert] = useState(true);
  useEffect(() => setAlert(loadPrefs().deadlineAlert), []);

  if (!p) return <main className="app onb muted">불러오는 중…</main>;

  return (
    <main className="app onb prep">
      <div className="prep-char">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/done.png" alt="준비 완료" width={120} height={112} className="done-img" />
      </div>
      <h1 className="onb-title center">{p.nickname}님의 과제를 만들<br />준비가 완료됐어요!</h1>
      <p className="onb-sub center">이제 일정을 같이 만들어 볼까요?</p>

      <div className="card setting-row">
        <span className="si"><Icon name="bell" /></span>
        <span className="st">
          <b>마감 알림 받기</b>
          <small className="muted">마감 하루 전과 계획한 시간에 알려 드려요</small>
        </span>
        <Toggle on={alert} label="마감 알림 받기" onChange={(v) => setAlert(savePrefs({ deadlineAlert: v }).deadlineAlert)} />
      </div>

      <div className="onb-bottom">
        <button className="onb-cta" onClick={() => router.push("/tasks/new")}>과제 만들기</button>
        <button className="plain" onClick={() => router.replace("/onboarding/preparing")}>다시 일정 정리하기</button>
      </div>
    </main>
  );
}
