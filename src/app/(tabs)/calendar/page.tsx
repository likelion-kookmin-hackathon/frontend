"use client";
import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import type { EventInput } from "@fullcalendar/core";
import { useRequireProfile } from "@/components/useRequireProfile";
import SlotRow from "@/components/SlotRow";
import { RISK_COLOR } from "@/lib/labels";
import { calcRisk } from "@/lib/risk";
import { allFixedEvents } from "@/lib/recurring";
import { dayKey, getNow } from "@/lib/time";
import { DAY_LABELS, DAY_ORDER, daysLabel } from "@/lib/recurring";
import type { FixedEventKind } from "@/types";

// FullCalendar 는 브라우저에서만 렌더 (SSR 오류 방지)
const CalendarView = dynamic(() => import("@/components/CalendarView"), {
  ssr: false,
  loading: () => <p className="muted">캘린더 불러오는 중…</p>,
});

/** S-07 캘린더(E-01, E-04): 고정 일정(회색) + 배치된 작업(위험도 색) */
export default function CalendarPage() {
  const app = useRequireProfile();
  const { state } = app;
  const [selected, setSelected] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({
    title: "",
    kind: "class" as FixedEventKind,
    repeat: "weekly" as "weekly" | "once",
    days: [] as number[],
    date: "",
    start: "18:00",
    end: "19:00",
  });
  const now = getNow();

  const risks = useMemo(
    () => Object.fromEntries(state.assignments.map((a) => [a.id, calcRisk(a, state, getNow())])),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state],
  );

  const events: EventInput[] = useMemo(() => {
    const fixed: EventInput[] = allFixedEvents(state, new Date(now.getTime() - 14 * 86400000), new Date(now.getTime() + 60 * 86400000)).map((e) => ({
      id: `fx:${e.id}`,
      title: e.title,
      start: e.start,
      end: e.end,
      backgroundColor: "#cfd3da",
      borderColor: "#cfd3da",
      textColor: "#3b4252",
    }));
    const work: EventInput[] = state.slots.map((s) => {
      const color = s.done ? "#8a8f98" : RISK_COLOR[risks[s.assignmentId]?.level ?? "safe"];
      return {
        id: s.id,
        title: `${s.done ? "✓ " : s.missed ? "✕ " : ""}${s.title}`,
        start: s.start,
        end: s.end,
        backgroundColor: color,
        borderColor: color,
        classNames: s.missed ? ["fc-missed"] : [],
      };
    });
    return [...fixed, ...work];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.fixedEvents, state.unavailable, state.slots, risks]);

  if (!state.profile) return <main className="app muted">불러오는 중…</main>;
  const valid =
    f.title.trim() !== "" && f.end > f.start && (f.repeat === "weekly" ? f.days.length > 0 : f.date !== "");

  async function addEvent() {
    if (!valid) return;
    setBusy(true);
    try {
      if (f.repeat === "weekly") {
        app.addUnavailable({ label: f.title.trim(), days: f.days, start: f.start, end: f.end, kind: f.kind });
      } else {
        app.addFixedEvent({
          title: f.title.trim(),
          kind: f.kind,
          start: new Date(`${f.date}T${f.start}:00`).toISOString(),
          end: new Date(`${f.date}T${f.end}:00`).toISOString(),
        });
      }
      setAdding(false);
      setF({ ...f, title: "", days: [], date: "" });
      // 진행 중인 과제가 있으면 바뀐 시간표 기준으로 복구 제안을 보여 준다 (조모임 시연 흐름)
      if (state.assignments.length > 0) {
        await new Promise((r) => setTimeout(r, 120));
        await app.proposeReschedule();
      }
    } finally {
      setBusy(false);
    }
  }

  const slot = selected ? state.slots.find((s) => s.id === selected) : undefined;
  const title = slot ? state.assignments.find((a) => a.id === slot.assignmentId)?.title : undefined;

  return (
    <main className="app wide">
      <div className="row between">
        <h1>캘린더</h1>
        <button className="small" onClick={() => setAdding(true)}>+ 일정 추가</button>
      </div>
      <div className="legend">
        <span><i style={{ background: RISK_COLOR.safe }} />안전</span>
        <span><i style={{ background: RISK_COLOR.caution }} />주의</span>
        <span><i style={{ background: RISK_COLOR.danger }} />위험</span>
        <span><i style={{ background: "#8a8f98" }} />완료</span>
        <span><i style={{ background: "#cfd3da" }} />고정 일정</span>
      </div>
      {adding && (
        <div className="sheet-wrap" onClick={() => setAdding(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="일정 추가">
            <h2 style={{ marginTop: 0 }}>일정 추가</h2>
            <div className="field">
              <label htmlFor="ev-title">일정 이름</label>
              <input id="ev-title" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="예: 조모임, 알바" />
            </div>
            <div className="chips">
              {([["class", "수업"], ["work", "알바"], ["etc", "기타"]] as const).map(([v, l]) => (
                <button key={v} className={`chip${f.kind === v ? " on" : ""}`} onClick={() => setF({ ...f, kind: v })}>{l}</button>
              ))}
            </div>
            <div className="chips" style={{ marginTop: 10 }}>
              <button className={`chip${f.repeat === "weekly" ? " on" : ""}`} onClick={() => setF({ ...f, repeat: "weekly" })}>매주 반복</button>
              <button className={`chip${f.repeat === "once" ? " on" : ""}`} onClick={() => setF({ ...f, repeat: "once" })}>그날 하루만</button>
            </div>
            {f.repeat === "weekly" ? (
              <div className="chips" style={{ marginTop: 10 }}>
                {DAY_ORDER.map((d) => (
                  <button key={d} className={`day-chip${f.days.includes(d) ? " on" : ""}`} aria-pressed={f.days.includes(d)}
                    onClick={() => setF({ ...f, days: f.days.includes(d) ? f.days.filter((x) => x !== d) : [...f.days, d] })}>
                    {DAY_LABELS[d]}
                  </button>
                ))}
              </div>
            ) : (
              <div className="field" style={{ marginTop: 10 }}>
                <label htmlFor="ev-date">날짜</label>
                <input id="ev-date" type="date" value={f.date} min={dayKey(now)} onChange={(e) => setF({ ...f, date: e.target.value })} />
              </div>
            )}
            <div className="row" style={{ marginTop: 10 }}>
              <input type="time" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} aria-label="시작 시간" />
              <span>~</span>
              <input type="time" value={f.end} onChange={(e) => setF({ ...f, end: e.target.value })} aria-label="끝 시간" />
            </div>
            {f.end <= f.start && <p className="muted" style={{ margin: "6px 0 0" }}>끝나는 시간은 시작보다 늦어야 해요. (자정을 넘기는 일정은 둘로 나눠 주세요)</p>}
            <div className="row" style={{ marginTop: 14 }}>
              <button className="secondary" onClick={() => setAdding(false)}>취소</button>
              <button disabled={!valid || busy} onClick={addEvent}>{busy ? "계산 중…" : "추가"}</button>
            </div>
            <p className="muted" style={{ margin: "8px 0 0" }}>추가하면 바뀐 시간표 기준으로 일정을 다시 짠 제안을 보여 줘요.</p>
          </div>
        </div>
      )}
      {slot && (
        <div style={{ position: "sticky", top: 0, zIndex: 5, background: "#fff" }}>
          <SlotRow slot={slot} assignmentTitle={title} showDate onToggle={app.toggleSlot} onMissed={app.markMissed} />
        </div>
      )}
      <CalendarView events={events} now={now} onSelect={(id) => setSelected(id.startsWith("fx:") ? null : id)} />

      <h2>내 시간표</h2>
      {state.unavailable.map((u) => (
        <div key={u.id} className="card row between">
          <span>
            <b>{u.label}</b>
            <span className="muted"> · {daysLabel(u.days)} {u.start}~{u.end}</span>
          </span>
          <button className="link-danger" onClick={() => app.removeUnavailable(u.id)}>삭제</button>
        </div>
      ))}
    </main>
  );
}
