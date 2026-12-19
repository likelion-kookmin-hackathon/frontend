"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useRequireProfile } from "@/components/useRequireProfile";
import Icon from "@/components/Icon";
import RiskBadge from "@/components/RiskBadge";
import { ASSIGNMENT_TYPE_LABEL, PERSONA_INFO, PREF_RANGE, PREFERRED_TIME_LABEL } from "@/lib/labels";
import { daysLabel } from "@/lib/recurring";
import { riskOf } from "@/lib/riskOf";
import { dDay, dDayLabel, dayKey, fmtMin, fmtTime, getNow, slotMinutes } from "@/lib/time";
import type { Slot } from "@/types";

const WEEK = ["일", "월", "화", "수", "목", "금", "토"];
const md = (d: Date | string) => {
  const x = new Date(d);
  return `${x.getMonth() + 1}월 ${x.getDate()}일`;
};
const range = (s: Slot) => `${fmtTime(s.start)}–${fmtTime(s.end) === "00:00" ? "24:00" : fmtTime(s.end)}`;

type StepStatus = "done" | "doing" | "todo" | "missed";
const STATUS_LABEL: Record<StepStatus, string> = { done: "완료", doing: "진행 중", todo: "예정", missed: "못 함" };

/** 과제 상세 (피그마 '과제 세부'): 진행률, 지금 할 일, AI 세부 일정, 과제 정보, 과제 공지 */
export default function TaskDetail() {
  const { id } = useParams<{ id: string }>();
  const app = useRequireProfile();
  const router = useRouter();
  const { state } = app;
  const [busy, setBusy] = useState(false);
  const [menu, setMenu] = useState(false);
  const now = getNow();
  const a = state.assignments.find((x) => x.id === id);
  const fb = state.feedback[id];
  const p = state.profile;

  const risk = useMemo(() => (a ? riskOf(a, state, getNow()) : null), [a, state]);
  const slots = useMemo(
    () => state.slots.filter((x) => x.assignmentId === id && !x.replanned).sort((x, y) => new Date(x.start).getTime() - new Date(y.start).getTime()),
    [state.slots, id],
  );

  if (!app.ready) return <main className="app muted">불러오는 중…</main>;
  if (!a || !risk) {
    return (
      <main className="app">
        <p>과제를 찾을 수 없어요.</p>
        <Link href="/home" className="btn">홈으로</Link>
      </main>
    );
  }

  // 진행률: 예상 소요 시간 중 완료한 작업 시간
  const live = a.subtasks.filter((s) => !s.dropped);
  const totalMin = live.reduce((n, s) => n + s.estimateMin, 0);
  const doneMin = Math.min(totalMin, slots.filter((s) => s.done).reduce((n, s) => n + slotMinutes(s), 0));
  const pct = totalMin ? Math.round((doneMin / totalMin) * 100) : 0;
  const finished = risk.level === "done";

  // 예상 완료일: 남은 예정 작업 중 마지막 날
  const planned = slots.filter((s) => !s.done && !s.missed);
  const lastPlanned = planned[planned.length - 1];
  const daysBefore = lastPlanned ? dDay(a.dueAt, new Date(lastPlanned.end)) : null;

  // 지금 할 일: 아직 안 끝난 가장 가까운 작업
  const nextSlot = planned.find((s) => new Date(s.end).getTime() >= now.getTime());
  const nextStepNo = nextSlot ? a.subtasks.findIndex((s) => s.id === nextSlot.subtaskId) + 1 : 0;
  const dayWord = (d: string) => {
    const k = dayKey(new Date(d));
    if (k === dayKey(now)) return "오늘";
    const t = new Date(now);
    t.setDate(t.getDate() + 1);
    return k === dayKey(t) ? "내일" : md(d);
  };

  // AI 세부 일정: 작업 단계별 (첫 배치 날짜, 시간, 상태)
  const steps = a.subtasks.map((st) => {
    const ss = slots.filter((s) => s.subtaskId === st.id);
    const status: StepStatus = st.dropped
      ? "missed"
      : ss.length && ss.every((s) => s.done)
        ? "done"
        : ss.some((s) => s.done) || (nextSlot && nextSlot.subtaskId === st.id && new Date(nextSlot.start) <= now)
          ? "doing"
          : ss.length && ss.every((s) => s.missed)
            ? "missed"
            : "todo";
    const first = ss.find((s) => !s.done && !s.missed) ?? ss[0];
    const actionable = ss.find((s) => !s.done && !s.missed && new Date(s.start) <= now);
    return { st, ss, status, first, actionable };
  });

  const due = new Date(a.dueAt);
  const persona = a.persona ?? p?.primaryType;
  const busyBlocks = state.unavailable;

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    try {
      await fn();
    } finally {
      setBusy(false);
    }
  }

  async function completeAll() {
    if (!window.confirm("남은 작업을 모두 완료로 표시할까요?")) return;
    for (const s of planned) app.toggleSlot(s.id);
  }

  return (
    <main className="app detail">
      <header className="detail-top">
        <button className="icon-btn" aria-label="뒤로" onClick={() => router.back()}><Icon name="back" /></button>
        <b>과제 상세</b>
        <div className="menu-wrap">
          <button className="icon-btn" aria-label="더보기" onClick={() => setMenu(!menu)}>⋯</button>
          {menu && (
            <div className="menu" role="menu">
              {risk.level === "danger" && !a.emergency && (
                <button role="menuitem" onClick={() => { setMenu(false); void run(() => app.proposeEmergency(a.id)); }}>긴급 마감 모드</button>
              )}
              <button role="menuitem" className="danger" onClick={() => {
                setMenu(false);
                if (window.confirm("이 과제를 삭제할까요?")) {
                  app.deleteAssignment(a.id);
                  router.push("/home");
                }
              }}>과제 삭제</button>
            </div>
          )}
        </div>
      </header>

      <div className="row" style={{ gap: 6, marginTop: 6 }}>
        <span className="pill">{ASSIGNMENT_TYPE_LABEL[a.type]}</span>
        {a.emergency && <span className="pill pink">긴급 마감 모드</span>}
        <span className={`pill ${dDay(a.dueAt, now) <= 1 ? "pink" : "gray"}`}>{dDayLabel(dDay(a.dueAt, now))}</span>
      </div>
      <h1 className="detail-title">{a.title}</h1>
      <p className="muted" style={{ margin: 0 }}>
        {md(due)} ({WEEK[due.getDay()]}) {fmtTime(due)} 마감
      </p>

      {/* 진행률 */}
      <section className="card" style={{ marginTop: 14 }}>
        <div className="row between">
          <b>{fmtMin(totalMin)} 중 {fmtMin(doneMin)} 했어요</b>
          <span className="accent big">{pct}%</span>
        </div>
        <div className="bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} style={{ marginTop: 8 }}>
          <div style={{ width: `${pct}%` }} />
        </div>
        <div className="row between" style={{ marginTop: 10 }}>
          <span className="muted" style={{ fontSize: 13 }}>
            {finished
              ? "과제를 끝냈어요"
              : lastPlanned && daysBefore !== null
                ? `이대로 하면 ${md(lastPlanned.end)}에 끝나요 · ${daysBefore > 0 ? `마감 ${daysBefore}일 전` : "마감 당일"}`
                : risk.reason || "배치된 일정이 없어요"}
          </span>
          {!finished && <RiskBadge level={risk.level} />}
        </div>
      </section>

      {/* 완료 후 피드백 */}
      {finished && (
        <section className="card">
          {fb ? (
            <>
              <b>{fb.message}</b>
              <p className="muted" style={{ margin: "6px 0 0" }}>하루 최대 작업량 {fmtMin(fb.beforeMin)} → {fmtMin(fb.afterMin)}</p>
            </>
          ) : (
            <>
              <b>과제를 끝냈어요! 계획은 어땠나요?</b>
              <div className="row" style={{ marginTop: 10 }}>
                <button className="secondary" onClick={() => app.submitFeedback(a.id, "tight")}>빡빡했어요</button>
                <button className="secondary" onClick={() => app.submitFeedback(a.id, "ok")}>적당했어요</button>
                <button className="secondary" onClick={() => app.submitFeedback(a.id, "loose")}>여유로웠어요</button>
              </div>
            </>
          )}
        </section>
      )}

      {/* 지금 할 일 */}
      {nextSlot && (
        <section className="card now-card">
          <span className="muted" style={{ fontSize: 13, fontWeight: 600 }}>지금 할 일</span>
          <b className="now-title">{nextStepNo > 0 ? `${nextStepNo}단계 ` : ""}{nextSlot.title}</b>
          <span className="muted">{dayWord(nextSlot.start)} {range(nextSlot)} · {fmtMin(slotMinutes(nextSlot))}</span>
        </section>
      )}

      {/* AI 세부 일정 */}
      <div className="row between" style={{ marginTop: 18 }}>
        <h2 style={{ margin: 0 }}>AI 세부 일정</h2>
        {!finished && (
          <button className="link-btn" disabled={busy} onClick={() => run(app.proposeReschedule)}>{busy ? "다시 짜는 중…" : "다시 짜기"}</button>
        )}
      </div>
      <ol className="detail-tl">
        {steps.map(({ st, ss, status, first, actionable }) => (
          <li key={st.id} className={status}>
            <span className="dot">{status === "done" && <Icon name="check" />}</span>
            <div className="body">
              <div className="row between">
                <span className="muted when">{first ? `${new Date(first.start).getMonth() + 1}/${new Date(first.start).getDate()}` : "미배치"}</span>
                <span className={`st ${status}`}>{STATUS_LABEL[status]}</span>
              </div>
              <b>{st.title}</b>
              <span className="muted meta">
                {fmtMin(st.estimateMin)}
                {first && ss.length === 1 ? ` · ${range(first)}` : ss.length > 1 ? ` · ${ss.length}번에 나눠서` : ""}
              </span>
              {actionable && (
                <div className="row" style={{ marginTop: 6 }}>
                  <button className="link-btn" onClick={() => app.toggleSlot(actionable.id)}>완료</button>
                  <button className="link-btn gray" onClick={() => app.markMissed(actionable.id)}>못 했어요</button>
                </div>
              )}
            </div>
          </li>
        ))}
      </ol>

      {/* 과제 정보 */}
      <h2>과제 정보</h2>
      <section className="card info-list">
        <div><span className="muted">마감 일시</span><b>{md(due)} ({WEEK[due.getDay()]}) {fmtTime(due)}</b></div>
        <div><span className="muted">과제 유형</span><b>{ASSIGNMENT_TYPE_LABEL[a.type]}</b></div>
        <div><span className="muted">예상 소요 시간</span><b>{fmtMin(totalMin)}</b></div>
        <div><span className="muted">작업 방식</span><b>{persona === "crammer" ? "한 번에 집중" : "매일 조금씩"}{persona ? ` · ${PERSONA_INFO[persona].name}` : ""}</b></div>
        {p && <div><span className="muted">선호 시간대</span><b>{PREFERRED_TIME_LABEL[p.preferredTime]} ({PREF_RANGE[p.preferredTime]})</b></div>}
        <div>
          <span className="muted">바쁜 시간</span>
          <b className="multi">
            {busyBlocks.length === 0 ? "없음" : busyBlocks.map((u) => <span key={u.id}>{daysLabel(u.days)} {u.start}–{u.end} {u.label}</span>)}
          </b>
        </div>
        {a.description && <div><span className="muted">추가 요청</span><b>{a.description}</b></div>}
      </section>

      {/* 과제 공지 */}
      <h2>과제 공지</h2>
      <section className="card">
        <p className="muted" style={{ margin: "0 0 6px", fontSize: 12 }}>과제 추가 때 붙여 넣은 내용</p>
        {a.sourceText ? <pre className="notice-text">{a.sourceText}</pre> : <p className="muted" style={{ margin: 0 }}>붙여 넣은 공지가 없어요.</p>}
      </section>

      {!finished && (
        <div className="detail-bottom">
          <button className="secondary" onClick={() => router.push("/home")}>다음에 이어서</button>
          <button onClick={completeAll} disabled={planned.length === 0}><Icon name="check" /> 과제 완료</button>
        </div>
      )}
    </main>
  );
}
