"use client";
import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import type { EventInput } from "@fullcalendar/core";
import { useRequireProfile } from "@/components/useRequireProfile";
import SlotRow from "@/components/SlotRow";
import { RISK_COLOR } from "@/lib/labels";
import { calcRisk } from "@/lib/risk";
import { allFixedEvents } from "@/lib/recurring";
import { getNow } from "@/lib/time";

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
  const slot = selected ? state.slots.find((s) => s.id === selected) : undefined;
  const title = slot ? state.assignments.find((a) => a.id === slot.assignmentId)?.title : undefined;

  return (
    <main className="app wide">
      <h1>캘린더</h1>
      {slot && (
        <div style={{ position: "sticky", top: 0, zIndex: 5, background: "#fff" }}>
          <SlotRow slot={slot} assignmentTitle={title} showDate onToggle={app.toggleSlot} onMissed={app.markMissed} />
        </div>
      )}
      <CalendarView events={events} now={now} onSelect={(id) => setSelected(id.startsWith("fx:") ? null : id)} />
    </main>
  );
}
