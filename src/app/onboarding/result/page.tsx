"use client";
import Link from "next/link";
import { useRequireProfile } from "@/components/useRequireProfile";
import { PERSONA_INFO } from "@/lib/labels";

/** S-02 유형 결과 (A-04): 유형명, 특징, 추천 작업 방식 */
export default function OnboardingResult() {
  const { state } = useRequireProfile();
  const p = state.profile;
  if (!p) return <main className="app muted">불러오는 중…</main>;
  const main = PERSONA_INFO[p.primaryType];
  const sub = p.secondaryType ? PERSONA_INFO[p.secondaryType] : null;

  return (
    <main className="app">
      <p className="muted">{p.nickname}님의 작업 유형</p>
      <h1>
        {main.emoji} {main.name}
      </h1>
      <div className="card">
        <p>
          <b>특징</b> {main.trait}
        </p>
        <p>
          <b>일정 분배 방식</b> {main.method}
        </p>
        {sub && (
          <p className="muted">
            보조 성향: {sub.emoji} {sub.name}
          </p>
        )}
      </div>
      <p>{p.typeSummary}</p>
      {/* TODO(P1, A-06) 계획성·집중력·실행력 그래프 */}
      <Link className="btn full" href="/home">
        시작하기
      </Link>
    </main>
  );
}
