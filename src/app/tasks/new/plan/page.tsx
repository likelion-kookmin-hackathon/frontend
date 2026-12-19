"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useRequireProfile } from "@/components/useRequireProfile";
import RiskBadge from "@/components/RiskBadge";
import SlotRow from "@/components/SlotRow";
import { PERSONA_INFO } from "@/lib/labels";
import { calcRisk } from "@/lib/risk";
import { fmtDate, fmtMin, getNow, slotMinutes } from "@/lib/time";
import type { Assignment, PersonaType, SubTask } from "@/types";

/** S-05 일정 결과: 날짜별 작업·예상 시간(C-04), 작업 수정(B-06), 일정 다시 생성(C-05), 확정 -> 홈 */
export default function PlanResult() {
  const app = useRequireProfile();
  const router = useRouter();
  const { state } = app;
  const draft = state.draft;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (app.ready && !draft) router.replace("/tasks/new");
  }, [app.ready, draft, router]);

  const mySlots = useMemo(
    () => (draft ? draft.slots.filter((s) => s.assignmentId === draft.assignment.id) : []),
    [draft],
  );
  const grouped = useMemo(() => {
    const m = new Map<string, typeof mySlots>();
    for (const s of mySlots) {
      const k = fmtDate(s.start);
      m.set(k, [...(m.get(k) ?? []), s]);
    }
    return [...m.entries()];
  }, [mySlots]);

  if (!draft || !state.profile) return <main className="app muted">불러오는 중…</main>;
  const a = draft.assignment;
  const risk = calcRisk(
    { ...a, plan: { ...(draft.stats[a.id] ?? { freeMin: 0, unplacedMin: 0 }), generatedAt: "" } },
    { ...state, slots: [...state.slots.filter((s) => s.done || s.missed), ...draft.slots] },
    getNow(),
  );
  const total = mySlots.reduce((n, s) => n + slotMinutes(s), 0);

  async function regenerate(next: Assignment) {
    setBusy(true);
    setError("");
    try {
      await app.regenerateDraft(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : "다시 만들지 못했어요.");
    } finally {
      setBusy(false);
    }
  }
  const editSub = (id: string, patch: Partial<SubTask>) =>
    ({ ...a, subtasks: a.subtasks.map((s) => (s.id === id ? { ...s, ...patch } : s)) }) as Assignment;

  return (
    <main className="app">
      <h1>{a.title}</h1>
      <div className="row">
        <RiskBadge level={risk.level} />
        <span className="muted">총 {fmtMin(total)} · {risk.reason}</span>
      </div>

      <h2>세부 작업 (수정 가능)</h2>
      {a.subtasks.map((s) => (
        <div key={s.id} className="card row between">
          <span style={{ textDecoration: s.dropped ? "line-through" : undefined }}>{s.title}</span>
          <span className="row" style={{ width: 150 }}>
            <input
              type="number"
              min={15}
              step={15}
              value={s.estimateMin}
              onChange={(e) => regenerateLocal(editSub(s.id, { estimateMin: Number(e.target.value) }))}
              aria-label={`${s.title} 예상 시간(분)`}
            />
            <span className="muted">분</span>
          </span>
        </div>
      ))}

      <div className="field">
        <label htmlFor="persona">일정 분배 방식</label>
        <select
          id="persona"
          value={a.persona ?? state.profile.primaryType}
          onChange={(e) => regenerateLocal({ ...a, persona: e.target.value as PersonaType })}
        >
          {(Object.keys(PERSONA_INFO) as PersonaType[]).map((k) => (
            <option key={k} value={k}>
              {PERSONA_INFO[k].emoji} {PERSONA_INFO[k].name} - {PERSONA_INFO[k].method}
            </option>
          ))}
        </select>
      </div>
      <button className="secondary full" disabled={busy} onClick={() => regenerate(a)}>
        {busy ? "다시 만드는 중…" : "이 설정으로 일정 다시 생성"}
      </button>

      <h2>날짜별 일정</h2>
      {grouped.map(([date, slots]) => (
        <div key={date}>
          <p className="muted" style={{ margin: "8px 0 4px" }}>
            {date}
          </p>
          {slots.map((s) => (
            <SlotRow key={s.id} slot={s} />
          ))}
        </div>
      ))}
      {risk.level === "danger" && <p className="error">이 일정으로는 마감이 위험해요. 시간을 줄이거나 마감일을 확인해 보세요.</p>}
      {error && <p className="error">{error}</p>}

      <div className="row" style={{ marginTop: 16 }}>
        <button className="secondary" onClick={() => { app.cancelDraft(); router.push("/home"); }}>
          취소
        </button>
        <button className="full" onClick={() => { app.confirmDraft(); router.push("/home"); }}>
          일정 확정
        </button>
      </div>
    </main>
  );

  // 입력을 바꿀 때마다 서버를 부르지 않도록, 값만 draft에 반영하고 "다시 생성"을 눌렀을 때 재계산
  function regenerateLocal(next: Assignment) {
    app.setDraftAssignment(next);
  }
}
