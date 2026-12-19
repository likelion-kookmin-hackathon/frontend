"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRequireProfile } from "@/components/useRequireProfile";
import RiskBadge from "@/components/RiskBadge";
import ProgressBar from "@/components/ProgressBar";
import SlotRow from "@/components/SlotRow";
import { calcProgress, calcRisk } from "@/lib/risk";
import { dayKey, dDay, dDayLabel, getNow } from "@/lib/time";

/** S-03 홈 대시보드: 오늘의 할 일(D-01), D-day(D-02), 완료 체크(D-03), 진행률(D-04), 위험도(D-05), 재조정(D-06) */
export default function Home() {
  const app = useRequireProfile();
  const { state } = app;
  const [busy, setBusy] = useState(false);
  const now = getNow();

  const risks = useMemo(
    () => Object.fromEntries(state.assignments.map((a) => [a.id, calcRisk(a, state, getNow())])),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state],
  );

  if (!state.profile) return <main className="app muted">불러오는 중…</main>;

  const today = dayKey(now);
  const todaySlots = state.slots.filter((s) => dayKey(new Date(s.start)) === today);
  const overdue = state.slots.filter((s) => !s.done && !s.replanned && (s.missed || new Date(s.end) < now));
  const hasDanger = Object.values(risks).some((r) => r.level === "danger");
  const titleOf = (id: string) => state.assignments.find((a) => a.id === id)?.title;

  async function reschedule() {
    setBusy(true);
    try {
      await app.reschedule();
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="app">
      <h1>{state.profile.nickname}님, 오늘 할 일</h1>

      {(overdue.length > 0 || hasDanger) && (
        <div className="banner">
          <p style={{ margin: "0 0 8px" }}>
            {overdue.length > 0 ? `밀린 작업이 ${overdue.length}개 있어요. ` : ""}
            {hasDanger ? "마감이 위험한 과제가 있어요." : ""}
          </p>
          <button disabled={busy} onClick={reschedule}>
            {busy ? "다시 짜는 중…" : "AI 일정 재조정"}
          </button>
        </div>
      )}

      <h2>오늘의 작업</h2>
      {todaySlots.length === 0 && <p className="muted">오늘 배치된 작업이 없어요.</p>}
      {todaySlots.map((s) => (
        <SlotRow key={s.id} slot={s} assignmentTitle={titleOf(s.assignmentId)} onToggle={app.toggleSlot} onMissed={app.markMissed} />
      ))}

      <div className="row between">
        <h2>내 과제</h2>
        <Link className="btn small" href="/tasks/new">
          새 과제 등록
        </Link>
      </div>
      {state.assignments.length === 0 && <p className="muted">과제를 등록하면 AI가 일정을 짜줘요.</p>}
      {state.assignments.map((a) => {
        const r = risks[a.id];
        return (
          <Link key={a.id} href={`/tasks/${a.id}`} style={{ textDecoration: "none", color: "inherit" }}>
            <div className="card">
              <div className="row between">
                <b>{a.title}</b>
                <span className="row">
                  <span className="muted">{dDayLabel(dDay(a.dueAt, now))}</span>
                  {r && <RiskBadge level={r.level} />}
                </span>
              </div>
              <ProgressBar value={calcProgress(a, state.slots)} />
              {r && <p className="muted" style={{ margin: "6px 0 0" }}>{r.reason}</p>}
            </div>
          </Link>
        );
      })}
    </main>
  );
}
