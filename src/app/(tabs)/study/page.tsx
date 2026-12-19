"use client";
import { useRequireProfile } from "@/components/useRequireProfile";

/** 스터디룸 (임시 자리). 화면은 와이어프레임 확정 후 별도 이슈에서 구현 */
export default function StudyPage() {
  const { state } = useRequireProfile();
  if (!state.profile) return <main className="app muted">불러오는 중…</main>;
  return (
    <main className="app">
      <h1>스터디룸</h1>
      <p className="muted">준비 중이에요.</p>
    </main>
  );
}
