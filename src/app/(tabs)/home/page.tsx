"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRequireProfile } from "@/components/useRequireProfile";
import RiskBadge from "@/components/RiskBadge";
import SlotRow from "@/components/SlotRow";
import Sparkline from "@/components/Sparkline";
import Character from "@/components/Character";
import Icon from "@/components/Icon";
import { APP_NAME, ASSIGNMENT_TYPE_LABEL, PERSONA_INFO } from "@/lib/labels";
import { riskOf } from "@/lib/riskOf";
import { dayKey, dDay, dDayLabel, fmtMin, fmtTime, getNow, slotMinutes } from "@/lib/time";
import { WEEK_LABELS, doneMinutesByDay, longDate, startOfWeek, weekDays, weekOfMonthLabel } from "@/lib/week";

/** S-03 홈: 오늘 진행률, 진행 중인 과제, 오늘의 작업(D-01·D-03), 마감(D-02·D-05), 이번 주 현황, 재조정(D-06) */
export default function Home() {
  const app = useRequireProfile();
  const { state } = app;
  const [busy, setBusy] = useState(false);
  const [showUnchecked, setShowUnchecked] = useState(false);
  const [briefingClosed, setBriefingClosed] = useState(false);
  const now = getNow();

  const risks = useMemo(
    () => Object.fromEntries(state.assignments.map((a) => [a.id, riskOf(a, state, getNow())])),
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
  const sh = state.serverHome; // 서버 모드: 서버가 계산한 숫자를 우선 사용
  const todayPct = sh
    ? Math.round(sh.today.progress * 100)
    : todayRelevant.length ? Math.round((todayDone / todayRelevant.length) * 100) : 0;

  // 현재 진행 중인 과제 = 다음에 해야 할 작업이 속한 과제
  const nextSlot = live
    .filter((s) => !s.done && !s.missed && new Date(s.end).getTime() >= now.getTime())
    .sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime())[0];
  const serverBlock = sh ? sh.today.current_block ?? sh.today.next_block : null;
  const currentId = sh ? (serverBlock ? String(serverBlock.assignment_id) : undefined) : nextSlot?.assignmentId;
  const current = currentId ? state.assignments.find((a) => a.id === currentId) : undefined;
  const currentNote = sh?.today.current_block ? "지금 하고 있는 작업이에요" : "작성하던 내용을 이어서 써요";

  // 지난 작업 중 완료/못 함을 체크하지 않은 것 (서버 기준)
  const uncheckedSlots = sh ? sh.unchecked.map((b) => state.slots.find((x) => x.id === String(b.id))).filter((x): x is NonNullable<typeof x> => !!x) : [];

  // 재조정 안내
  const overdue = live.filter((s) => !s.done && (s.missed || new Date(s.end) < now));
  const hasDanger = Object.values(risks).some((r) => r.level === "danger");

  // 다가오는 마감
  const upcoming = state.assignments
    .filter((a) => risks[a.id]?.level !== "done")
    .sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime())
    .slice(0, 3);

  // 오늘의 마감 (없으면 가장 가까운 마감)
  const dueToday = upcoming.filter((a) => dDay(a.dueAt, now) <= 0);
  const dueList = dueToday.length ? dueToday : upcoming;

  // 이번 주
  const days = weekDays(now);
  const weekStart = startOfWeek(now);
  const lastWeekStart = new Date(weekStart);
  lastWeekStart.setDate(weekStart.getDate() - 7);
  const thisWeekDone = doneMinutesByDay(state.slots, weekStart);
  const lastWeekTotal = doneMinutesByDay(state.slots, lastWeekStart).reduce((n, v) => n + v, 0);
  const thisWeekTotal = thisWeekDone.reduce((n, v) => n + v, 0);
  const focusNow = sh ? sh.week.focus_minutes : thisWeekTotal;
  const focusLast = sh ? sh.week.last_week_focus_minutes : lastWeekTotal;
  const delta = sh
    ? sh.week.focus_change === null ? null : Math.round(sh.week.focus_change * 100)
    : lastWeekTotal > 0 ? Math.round(((thisWeekTotal - lastWeekTotal) / lastWeekTotal) * 100) : null;
  const slotDays = new Set(live.filter((s) => s.assignmentId !== "history").map((s) => dayKey(new Date(s.start))));
  const dueDays = new Set(state.assignments.map((a) => dayKey(new Date(a.dueAt))));

  const weekKeys = new Set(days.map((d) => dayKey(d)));
  const weekAssignments = state.assignments.filter(
    (a) => weekKeys.has(dayKey(new Date(a.dueAt))) || live.some((s) => s.assignmentId === a.id && weekKeys.has(dayKey(new Date(s.start)))),
  );
  const weekTotalCount = sh ? sh.week.assignments_total : weekAssignments.length;
  const weekDoneCount = sh ? sh.week.assignments_done : weekAssignments.filter((a) => risks[a.id]?.level === "done").length;
  const weekUpcomingCount = sh ? sh.week.assignments_upcoming : weekAssignments.length - weekDoneCount;
  const briefing = sh?.briefing;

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
      {/* 상단: 로고 자리 + 다크모드/알림 (아직 기능 없음) */}
      <header className="home-top">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/logo.png" alt={APP_NAME} width={90} height={30} className="logo-home" />
        <div className="row">
          <button className="icon-btn" aria-label="알림" disabled>
            <Icon name="bell" />
          </button>
        </div>
      </header>

      <div className="greet">
        <div>
          {sh ? (
            uncheckedSlots.length > 0 ? (
              <button className="bubble" onClick={() => setShowUnchecked(!showUnchecked)}>
                체크 안 한 작업이 {uncheckedSlots.length}개 있어요. 확인해 볼까요?
              </button>
            ) : (
              <div className="bubble">오늘도 마감까지 같이 가 볼까요?</div>
            )
          ) : (
            <div className="bubble">오늘 놓친 과제는 없는지 확인해 볼까요?</div>
          )}
        </div>
        <div className="char">
          <Character gender={profile.gender} size={108} />
        </div>
      </div>

      {/* 오늘 진행률 */}
      <section className="hero-card" aria-label="오늘 진행률">
        <div className="muted">{weekOfMonthLabel(now)}</div>
        <p className="hero-title">
          {profile.nickname}님, 오늘 <span className="accent">과제 목표</span>가 준비됐어요!
        </p>
        <div className="muted">지금 진행중인 과제 마무리해 볼까요?</div>
        <div className="row between" style={{ marginTop: 14 }}>
          <span style={{ fontWeight: 600 }}>오늘 진행률</span>
          <span className="accent big">{todayPct}%</span>
        </div>
        <div className="bar" role="progressbar" aria-valuenow={todayPct} aria-valuemin={0} aria-valuemax={100} style={{ marginTop: 6 }}>
          <div style={{ width: `${todayPct}%` }} />
        </div>
      </section>

      {showUnchecked && uncheckedSlots.length > 0 && (
        <section className="card panel" aria-label="체크 안 한 작업">
          <h2 className="panel-title">체크 안 한 작업</h2>
          {uncheckedSlots.map((x) => (
            <SlotRow key={x.id} slot={x} assignmentTitle={titleOf(x.assignmentId)} onToggle={app.toggleSlot} onMissed={app.markMissed} />
          ))}
        </section>
      )}

      {sh ? (
        briefing && briefing.action === "replan" && !briefingClosed && (
          <div className="banner">
            <p style={{ margin: "0 0 4px", fontWeight: 600 }}>{briefing.headline}</p>
            <p style={{ margin: "0 0 8px" }}>{briefing.message}</p>
            <div className="row">
              <button className="secondary" onClick={() => setBriefingClosed(true)}>괜찮아요</button>
              <button disabled={busy} onClick={reschedule}>{busy ? "다시 짜는 중…" : "일정 다시 짜기"}</button>
            </div>
          </div>
        )
      ) : (
        (overdue.length > 0 || hasDanger) && (
          <div className="banner">
            <p style={{ margin: "0 0 8px" }}>
              {overdue.length > 0 ? `밀린 작업이 ${overdue.length}개 있어요. ` : ""}
              {hasDanger ? "마감이 위험한 과제가 있어요." : ""}
            </p>
            <button disabled={busy} onClick={reschedule}>
              {busy ? "다시 짜는 중…" : "AI 일정 재조정"}
            </button>
          </div>
        )
      )}

      {/* 진행 중인 과제 */}
      <section className="card panel">
        <h2 className="panel-title">진행 중인 과제</h2>
        {current ? (
          <div className="item">
            <span className="item-icon"><Icon name="book" /></span>
            <div className="item-body">
              <span className="muted">{currentNote}</span>
              <b>{current.title}</b>
            </div>
            <Link className="btn" href={`/tasks/${current.id}`}>이어하기</Link>
          </div>
        ) : (
          <p className="muted" style={{ margin: 0 }}>진행 중인 과제가 없어요. 아래 + 버튼으로 과제를 추가해 보세요.</p>
        )}
      </section>

      {/* 오늘의 마감 */}
      <section className="card panel">
        <h2 className="panel-title">{dueToday.length ? "오늘의 마감" : "다가오는 마감"}</h2>
        {dueList.length === 0 && <p className="muted" style={{ margin: 0 }}>등록된 과제가 없어요.</p>}
        {dueList.map((a) => {
          const n = dDay(a.dueAt, now);
          const r = risks[a.id];
          return (
            <Link key={a.id} href={`/tasks/${a.id}`} className="item" style={{ textDecoration: "none" }}>
              <span className="item-icon red"><Icon name="alarm" /></span>
              <div className="item-body">
                <span className="muted">
                  {ASSIGNMENT_TYPE_LABEL[a.type]} · {fmtTime(a.dueAt)} 마감
                </span>
                <b>{a.title}</b>
              </div>
              <div className="row">
                <span className={`pill ${n <= 0 ? "pink" : ""}`}>{dDayLabel(n)}</span>
                {r && <RiskBadge level={r.level} />}
              </div>
            </Link>
          );
        })}
      </section>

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

      {/* 오늘의 작업: 완료 체크 / 못 했어요 */}
      <h2>오늘의 작업</h2>
      {todaySlots.length === 0 && <p className="muted">오늘 배치된 작업이 없어요.</p>}
      {todaySlots.map((s) => (
        <SlotRow key={s.id} slot={s} assignmentTitle={titleOf(s.assignmentId)} onToggle={app.toggleSlot} onMissed={app.markMissed} />
      ))}

      {/* 주간 성장 */}
      <section className="card growth">
        <div className="row between">
          <b>주간 성장</b>
        </div>
        <div className="row between" style={{ marginTop: 8 }}>
          <div>
            <div className="muted">집중 시간</div>
            <div className="row" style={{ marginTop: 2 }}>
              <span className="big-num">{focusNow ? fmtMin(focusNow) : "0분"}</span>
              {delta !== null && <span className={`delta ${delta >= 0 ? "up" : "down"}`}>{delta >= 0 ? "▲" : "▼"} {Math.abs(delta)}%</span>}
            </div>
            <div className="row" style={{ marginTop: 8 }}>
              <span className="pill">이번 주 {fmtMin(focusNow)}</span>
              <span className="pill gray">지난 주 {fmtMin(focusLast)}</span>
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
            {weekDoneCount}/{weekTotalCount} 완료
          </span>
        </div>
        <div className="sum-grid">
          <div>
            <span className="muted">과제</span>
            <b>{weekTotalCount}개</b>
          </div>
          <div>
            <span className="muted">완료</span>
            <b>{weekDoneCount}개</b>
          </div>
          <div>
            <span className="muted">예정</span>
            <b>{weekUpcomingCount}개</b>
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
