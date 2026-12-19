"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRequireProfile } from "@/components/useRequireProfile";
import RiskBadge from "@/components/RiskBadge";
import SlotRow from "@/components/SlotRow";
import Sparkline from "@/components/Sparkline";
import { APP_NAME, ASSIGNMENT_TYPE_LABEL, PERSONA_INFO } from "@/lib/labels";
import { calcRisk } from "@/lib/risk";
import { dayKey, dDay, dDayLabel, fmtMin, fmtTime, getNow, slotMinutes } from "@/lib/time";
import { WEEK_LABELS, doneMinutesByDay, longDate, startOfWeek, weekDays, weekOfMonthLabel } from "@/lib/week";

/** S-03 홈: 오늘 진행률, 진행 중인 과제, 오늘의 작업(D-01·D-03), 마감(D-02·D-05), 이번 주 현황, 재조정(D-06) */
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
  const profile = state.profile;

  const titleOf = (id: string) => state.assignments.find((a) => a.id === id)?.title;
  const live = state.slots.filter((s) => !s.replanned);

  // 오늘
  const today = dayKey(now);
  const todaySlots = state.slots.filter((s) => dayKey(new Date(s.start)) === today);
  const todayRelevant = todaySlots.filter((s) => !s.replanned);
  const todayDone = todayRelevant.filter((s) => s.done).length;
  const todayPct = todayRelevant.length ? Math.round((todayDone / todayRelevant.length) * 100) : 0;

  // 현재 진행 중인 과제 = 다음에 해야 할 작업이 속한 과제
  const nextSlot = live
    .filter((s) => !s.done && !s.missed && new Date(s.end).getTime() >= now.getTime())
    .sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime())[0];
  const current = nextSlot ? state.assignments.find((a) => a.id === nextSlot.assignmentId) : undefined;

  // 재조정 안내
  const overdue = live.filter((s) => !s.done && (s.missed || new Date(s.end) < now));
  const hasDanger = Object.values(risks).some((r) => r.level === "danger");

  // 다가오는 마감
  const upcoming = state.assignments
    .filter((a) => risks[a.id]?.level !== "done")
    .sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime())
    .slice(0, 3);

  // 이번 주
  const days = weekDays(now);
  const weekStart = startOfWeek(now);
  const lastWeekStart = new Date(weekStart);
  lastWeekStart.setDate(weekStart.getDate() - 7);
  const thisWeekDone = doneMinutesByDay(state.slots, weekStart);
  const lastWeekTotal = doneMinutesByDay(state.slots, lastWeekStart).reduce((n, v) => n + v, 0);
  const thisWeekTotal = thisWeekDone.reduce((n, v) => n + v, 0);
  const delta = lastWeekTotal > 0 ? Math.round(((thisWeekTotal - lastWeekTotal) / lastWeekTotal) * 100) : null;
  const slotDays = new Set(live.filter((s) => s.assignmentId !== "history").map((s) => dayKey(new Date(s.start))));
  const dueDays = new Set(state.assignments.map((a) => dayKey(new Date(a.dueAt))));

  const weekKeys = new Set(days.map((d) => dayKey(d)));
  const weekAssignments = state.assignments.filter(
    (a) => weekKeys.has(dayKey(new Date(a.dueAt))) || live.some((s) => s.assignmentId === a.id && weekKeys.has(dayKey(new Date(s.start)))),
  );
  const weekDoneCount = weekAssignments.filter((a) => risks[a.id]?.level === "done").length;

  async function reschedule() {
    setBusy(true);
    try {
      await app.proposeReschedule();
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="app">
      <header className="home-head">
        <span className="brand" aria-label={APP_NAME}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="9" />
            <path d="m8 12 3 3 5-6" />
          </svg>
          {APP_NAME}
        </span>
      </header>
      <h1 style={{ fontSize: 20 }}>{profile.nickname}님, 오늘도 화이팅이에요!</h1>

      {/* 오늘 진행률 */}
      <section className="hero-card" aria-label="오늘 진행률">
        <div className="hero-top">
          <div>
            <div className="muted">{longDate(now)}</div>
            <p className="hero-title">
              {profile.nickname}님, 오늘 <span className="accent">과제 목표</span>가 준비됐어요!
            </p>
            <div className="muted">
              {todayRelevant.length ? `오늘 작업 ${todayRelevant.length}개 중 ${todayDone}개 완료` : "오늘 배치된 작업이 없어요"}
            </div>
          </div>
          <div className="char">
            <div className="ph-circle">캐릭터</div>
            <span className="pill">{PERSONA_INFO[profile.primaryType].name}</span>
          </div>
        </div>
        <div className="row between" style={{ marginTop: 14 }}>
          <span style={{ fontWeight: 600 }}>
            오늘 진행률 <span className="accent big">{todayPct}%</span>
          </span>
        </div>
        <div className="bar" role="progressbar" aria-valuenow={todayPct} aria-valuemin={0} aria-valuemax={100} style={{ marginTop: 6 }}>
          <div style={{ width: `${todayPct}%` }} />
        </div>
      </section>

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

      {/* 현재 진행 중인 과제 */}
      <section className="card">
        <div className="muted" style={{ color: "var(--primary)", fontWeight: 600 }}>
          현재 진행중인 과제
        </div>
        {current && nextSlot ? (
          <>
            <div className="row between" style={{ margin: "6px 0 2px" }}>
              <b style={{ fontSize: 18 }}>{current.title}</b>
              {risks[current.id] && <RiskBadge level={risks[current.id].level} />}
            </div>
            <div className="muted">
              다음 작업: {nextSlot.title} · {dayKey(new Date(nextSlot.start)) === today ? "오늘" : `${new Date(nextSlot.start).getMonth() + 1}/${new Date(nextSlot.start).getDate()}`} {fmtTime(nextSlot.start)} ({fmtMin(slotMinutes(nextSlot))})
            </div>
            <Link className="btn full" style={{ marginTop: 12 }} href={`/tasks/${current.id}`}>
              과제로 돌아가기
            </Link>
          </>
        ) : (
          <p className="muted" style={{ margin: "8px 0 0" }}>
            진행 중인 과제가 없어요. 아래 + 버튼으로 과제를 추가해 보세요.
          </p>
        )}
      </section>

      {/* 오늘의 작업: 완료 체크 / 못 했어요 */}
      <h2>오늘의 작업</h2>
      {todaySlots.length === 0 && <p className="muted">오늘 배치된 작업이 없어요.</p>}
      {todaySlots.map((s) => (
        <SlotRow key={s.id} slot={s} assignmentTitle={titleOf(s.assignmentId)} onToggle={app.toggleSlot} onMissed={app.markMissed} />
      ))}

      {/* 다가오는 마감 */}
      <h2>다가오는 마감</h2>
      {upcoming.length === 0 && <p className="muted">등록된 과제가 없어요.</p>}
      {upcoming.map((a) => {
        const n = dDay(a.dueAt, now);
        const r = risks[a.id];
        return (
          <Link key={a.id} href={`/tasks/${a.id}`} style={{ textDecoration: "none" }}>
            <div className={`card due-card${n <= 0 ? " today" : ""}`}>
              <div className="row between">
                <div>
                  <b>{a.title}</b>
                  <div className="muted">
                    {ASSIGNMENT_TYPE_LABEL[a.type]} · {fmtTime(a.dueAt)} 마감
                  </div>
                </div>
                <div className="row">
                  <span className={`pill ${n <= 0 ? "hot" : ""}`}>{dDayLabel(n)}</span>
                  {r && <RiskBadge level={r.level} />}
                </div>
              </div>
            </div>
          </Link>
        );
      })}

      {/* 이번 주 */}
      <div className="row between">
        <h2>이번 주</h2>
        <span className="muted">{weekOfMonthLabel(now)}</span>
      </div>
      <section className="card week" aria-label="이번 주 달력">
        {days.map((d, i) => {
          const k = dayKey(d);
          const cls = k === today ? "today" : dueDays.has(k) ? "due" : slotDays.has(k) ? "has" : "";
          return (
            <div key={k} className="wd">
              <span className="muted">{WEEK_LABELS[i]}</span>
              <span className={`num ${cls}`}>{d.getDate()}</span>
            </div>
          );
        })}
      </section>

      {/* 주간 성장 */}
      <section className="card growth">
        <div className="row between">
          <b>주간 성장</b>
        </div>
        <div className="row between" style={{ marginTop: 8 }}>
          <div>
            <div className="muted">집중 시간</div>
            <div className="row" style={{ marginTop: 2 }}>
              <span className="big-num">{thisWeekTotal ? fmtMin(thisWeekTotal) : "0분"}</span>
              {delta !== null && <span className={`delta ${delta >= 0 ? "up" : "down"}`}>{delta >= 0 ? "▲" : "▼"} {Math.abs(delta)}%</span>}
            </div>
            <div className="row" style={{ marginTop: 8 }}>
              <span className="pill">이번 주 {fmtMin(thisWeekTotal)}</span>
              <span className="pill gray">지난 주 {fmtMin(lastWeekTotal)}</span>
            </div>
          </div>
          <Sparkline values={thisWeekDone} />
        </div>
      </section>

      {/* 이번 주 요약 */}
      <section className="card">
        <div className="row between">
          <b>이번주 요약</b>
          <span className="muted">
            {weekDoneCount}/{weekAssignments.length} 완료
          </span>
        </div>
        <div className="sum-grid">
          <div>
            <span className="muted">과제</span>
            <b>{weekAssignments.length}개</b>
          </div>
          <div>
            <span className="muted">완료</span>
            <b>{weekDoneCount}개</b>
          </div>
          <div>
            <span className="muted">예정</span>
            <b>{weekAssignments.length - weekDoneCount}개</b>
          </div>
        </div>
        {/* TODO: 뱃지 기능이 정해지면 구현. 지금은 와이어프레임의 자리만 표시 */}
        <div className="muted" style={{ margin: "14px 0 8px" }}>
          이번주 뱃지
        </div>
        <div className="badge-grid">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="ph-box">
              뱃지 {n}
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
