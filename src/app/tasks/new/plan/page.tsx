"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useRequireProfile } from "@/components/useRequireProfile";
import WizardHeader from "@/components/WizardHeader";
import Icon from "@/components/Icon";
import RiskBadge from "@/components/RiskBadge";
import { calcRisk } from "@/lib/risk";
import { dDay, dayKey, fmtMin, getNow, slotMinutes } from "@/lib/time";
import type { Assignment } from "@/types";

/** 과제 추가 3/3: AI가 짠 계획 확인. 시간 수정(연필) -> 자동 재생성, 다시 짜기 -> 2단계로, 과제 추가하기 -> 확정 */
export default function NewTaskStep3() {
  const app = useRequireProfile();
  const router = useRouter();
  const { state } = app;
  const draft = state.draft;
  const [editing, setEditing] = useState<{ id: string; min: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // 확정 직후에는 draft 가 비워지므로, 홈으로 이동 중일 때는 1단계로 되돌리지 않는다
  const leaving = useRef(false);
  useEffect(() => {
    if (app.ready && !draft && !leaving.current) router.replace("/tasks/new");
  }, [app.ready, draft, router]);

  const mySlots = useMemo(
    () => (draft ? draft.slots.filter((s) => s.assignmentId === draft.assignment.id) : []),
    [draft],
  );
  // 같은 날짜·같은 작업은 한 줄로 합쳐서 보여줌
  const rows = useMemo(() => {
    const m = new Map<string, { key: string; date: Date; subtaskId: string; title: string; min: number }>();
    for (const s of mySlots) {
      const d = new Date(s.start);
      const key = `${dayKey(d)}|${s.subtaskId}|${s.title}`;
      const cur = m.get(key);
      if (cur) cur.min += slotMinutes(s);
      else m.set(key, { key, date: d, subtaskId: s.subtaskId, title: s.title, min: slotMinutes(s) });
    }
    return [...m.values()].sort((a, b) => a.date.getTime() - b.date.getTime());
  }, [mySlots]);

  if (!draft || !state.profile) return <main className="app muted">불러오는 중…</main>;
  const a = draft.assignment;
  const total = mySlots.reduce((n, s) => n + slotMinutes(s), 0);
  const hasRevision = mySlots.some((s) => s.subtaskId === "revision");
  const last = mySlots.length ? new Date(mySlots[mySlots.length - 1].end) : null;
  const daysBefore = last ? dDay(a.dueAt, last) : 0;
  const risk =
    draft.risk ??
    calcRisk(
      { ...a, plan: { ...(draft.stats[a.id] ?? { freeMin: 0, unplacedMin: 0 }), generatedAt: "" } },
      { ...state, slots: [...state.slots.filter((s) => s.done || s.missed), ...draft.slots] },
      getNow(),
    );

  async function applyEdit() {
    if (!editing) return;
    const next: Assignment = {
      ...a,
      subtasks: a.subtasks.map((s) => (s.id === editing.id ? { ...s, estimateMin: editing.min } : s)),
    };
    setBusy(true);
    setError("");
    try {
      await app.regenerateDraft(next);
      setEditing(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "다시 만들지 못했어요.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="app has-cta">
      <WizardHeader step={3} />
      <h1>AI가 계획을 짰어요!</h1>

      <div className="hero plan-hero">
        <div className="hero-text">
          <div className="t">{a.title}</div>
          {last ? (
            <>
              <div className="d">
                {last.getMonth() + 1}월 {last.getDate()}일 완료 예정
              </div>
              <div className="muted">
                {daysBefore > 0 ? `마감 ${daysBefore}일 전` : "마감 당일"} · 총 {fmtMin(total)}
                {hasRevision ? " (수정 전용 시간 포함)" : ""}
              </div>
            </>
          ) : (
            <div className="d">배치할 시간이 없어요</div>
          )}
        </div>
        <span className="flag-ph" aria-hidden="true"><Icon name="flag" /></span>
      </div>
      <div className="row" style={{ margin: "-8px 0 14px" }}>
        <RiskBadge level={risk.level} />
        <span className="muted">{risk.reason}</span>
      </div>

      <h2>세부 일정</h2>
      <ul className="tl">
        {rows.map((r) => {
          const sub = a.subtasks.find((s) => s.id === r.subtaskId);
          const isEditing = editing && sub && editing.id === sub.id;
          return (
            <li key={r.key}>
              <div className="item">
                <span className="date">
                  {r.date.getMonth() + 1}월 {r.date.getDate()}일
                </span>
                <span className="name">
                  {r.title}
                  <small>{fmtMin(r.min)}</small>
                </span>
                {sub && (
                  <button className="edit" aria-label={`${sub.title} 시간 수정`} onClick={() => setEditing({ id: sub.id, min: sub.estimateMin })}>
                    <Icon name="pencil" />
                  </button>
                )}
              </div>
              {isEditing && editing && (
                <div className="card" style={{ marginTop: 6 }}>
                  <p className="muted" style={{ margin: "0 0 8px" }}>
                    {sub!.title} 전체 시간
                  </p>
                  <div className="stepper-input" style={{ marginBottom: 8 }}>
                    <button aria-label="15분 줄이기" onClick={() => setEditing({ ...editing, min: Math.max(15, editing.min - 15) })}>
                      −
                    </button>
                    <span>{fmtMin(editing.min)}</span>
                    <button aria-label="15분 늘리기" onClick={() => setEditing({ ...editing, min: editing.min + 15 })}>
                      +
                    </button>
                  </div>
                  <div className="row">
                    <button className="secondary small" onClick={() => setEditing(null)}>
                      취소
                    </button>
                    <button className="small" disabled={busy} onClick={applyEdit}>
                      {busy ? "다시 짜는 중…" : "적용"}
                    </button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {rows.length === 0 && <p className="muted">마감 전에 배치할 수 있는 시간이 없어요. 이전 단계에서 마감일이나 불가용 시간을 확인해 보세요.</p>}
      {error && <p className="error">{error}</p>}

      <div className="cta-bar">
        <div className="inner">
          <button className="secondary" onClick={() => router.push("/tasks/new/info")}>
            다시 짜기
          </button>
          <button
            onClick={() => {
              leaving.current = true;
              app.confirmDraft();
              router.push("/home");
            }}
          >
            과제 추가하기
          </button>
        </div>
      </div>
    </main>
  );
}
