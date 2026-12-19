"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useRequireProfile } from "@/components/useRequireProfile";
import RiskBadge from "@/components/RiskBadge";
import ProgressBar from "@/components/ProgressBar";
import SlotRow from "@/components/SlotRow";
import { ASSIGNMENT_TYPE_LABEL } from "@/lib/labels";
import { calcProgress } from "@/lib/risk";
import { riskOf } from "@/lib/riskOf";
import { dDay, dDayLabel, fmtDate, fmtMin, getNow } from "@/lib/time";

/** S-06 과제 상세(체크리스트): 완료 체크(D-03), 진행률(D-04), 위험도(D-05), 재조정(D-06), 긴급 마감 모드(D-07) */
export default function TaskDetail() {
  const { id } = useParams<{ id: string }>();
  const app = useRequireProfile();
  const router = useRouter();
  const { state } = app;
  const [busy, setBusy] = useState(false);
  const now = getNow();
  const a = state.assignments.find((x) => x.id === id);
  const fb = state.feedback[id];

  const risk = useMemo(() => (a ? riskOf(a, state, getNow()) : null), [a, state]);
  const grouped = useMemo(() => {
    const m = new Map<string, typeof state.slots>();
    for (const s of state.slots.filter((x) => x.assignmentId === id)) {
      const k = fmtDate(s.start);
      m.set(k, [...(m.get(k) ?? []), s]);
    }
    return [...m.entries()];
  }, [state, id]);

  if (!app.ready) return <main className="app muted">불러오는 중…</main>;
  if (!a || !risk) {
    return (
      <main className="app">
        <p>과제를 찾을 수 없어요.</p>
        <Link href="/home" className="btn">홈으로</Link>
      </main>
    );
  }

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    try {
      await fn();
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="app">
      <Link href="/home" className="muted">← 홈</Link>
      <h1>{a.title}</h1>
      <p className="muted">
        {ASSIGNMENT_TYPE_LABEL[a.type]} · {fmtDate(a.dueAt)} 마감 · {dDayLabel(dDay(a.dueAt, now))}
        {a.emergency ? " · 긴급 마감 모드" : ""}
      </p>
      <ProgressBar value={calcProgress(a, state.slots)} />

      <div className="card" style={{ marginTop: 12 }}>
        <div className="row between">
          <RiskBadge level={risk.level} />
          <span className="muted">남은 작업 {fmtMin(risk.remainingMin)}</span>
        </div>
        <p style={{ margin: "8px 0 0" }}>{risk.reason}</p>
      </div>

      <div className="row" style={{ marginBottom: 12 }}>
        {risk.level !== "done" && (
          <button className="secondary" disabled={busy} onClick={() => run(app.proposeReschedule)}>
            AI 일정 재조정
          </button>
        )}
        {risk.level === "danger" && !a.emergency && (
          <button disabled={busy} onClick={() => run(() => app.proposeEmergency(a.id))}>
            긴급 마감 모드
          </button>
        )}
      </div>
      {a.emergency && <p className="muted">필수 작업 위주로 다시 짠 최소 제출 계획이에요.</p>}

      {risk.level === "done" && (
        <div className="card" style={{ marginBottom: 12 }}>
          {fb ? (
            <>
              <b>{fb.message}</b>
              <p className="muted" style={{ margin: "6px 0 0" }}>
                하루 최대 작업량 {fmtMin(fb.beforeMin)} → {fmtMin(fb.afterMin)}
              </p>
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
        </div>
      )}

      <h2>작업 체크리스트</h2>
      {grouped.map(([date, slots]) => (
        <div key={date}>
          <p className="muted" style={{ margin: "8px 0 4px" }}>{date}</p>
          {slots.map((s) => (
            <SlotRow key={s.id} slot={s} onToggle={app.toggleSlot} onMissed={app.markMissed} />
          ))}
        </div>
      ))}

      <button
        className="secondary small"
        style={{ marginTop: 24 }}
        onClick={() => {
          if (window.confirm("이 과제를 삭제할까요?")) {
            app.deleteAssignment(a.id);
            router.push("/home");
          }
        }}
      >
        과제 삭제
      </button>
    </main>
  );
}
