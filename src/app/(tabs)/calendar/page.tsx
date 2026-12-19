"use client";
import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import type { EventInput } from "@fullcalendar/core";
import Icon from "@/components/Icon";
import { useRequireProfile } from "@/components/useRequireProfile";
import { RISK_COLOR } from "@/lib/labels";
import { riskOf } from "@/lib/riskOf";
import { allFixedEvents, DAY_LABELS, DAY_ORDER } from "@/lib/recurring";
import { dDay, dDayLabel, dayKey, fmtTime, getNow } from "@/lib/time";
import { startOfWeek, weekDays } from "@/lib/week";
import type { FixedEvent, FixedEventKind, Slot } from "@/types";

// FullCalendar 는 브라우저에서만 렌더 (SSR 오류 방지)
const CalendarView = dynamic(() => import("@/components/CalendarView"), {
  ssr: false,
  loading: () => <p className="muted">캘린더 불러오는 중…</p>,
});

type Cat = "task" | "class" | "personal" | "due";
const CAT_LABEL: Record<Cat, string> = { task: "과제", class: "수업", personal: "개인", due: "마감" };
const WEEK = ["일", "월", "화", "수", "목", "금", "토"];
const catOfFixed = (k: FixedEventKind): Cat => (k === "class" ? "class" : "personal");

interface Item {
  key: string;
  start: string;
  end: string;
  title: string;
  cat: Cat;
  slot?: Slot;
  dueIn?: number;
}

/** 캘린더: 월간(칩 + 날짜별 목록) / 주간(시간표) */
export default function CalendarPage() {
  const app = useRequireProfile();
  const { state } = app;
  const now = getNow();
  const [view, setView] = useState<"month" | "week">("month");
  const [cursor, setCursor] = useState<Date>(() => getNow());
  const [day, setDay] = useState<string>(() => dayKey(getNow()));
  const [selected, setSelected] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [briefingClosed, setBriefingClosed] = useState(false);
  const [replanning, setReplanning] = useState(false);
  const [f, setF] = useState({
    title: "",
    kind: "class" as FixedEventKind,
    repeat: "weekly" as "weekly" | "once",
    days: [] as number[],
    date: "",
    start: "18:00",
    end: "19:00",
  });

  const risks = useMemo(
    () => Object.fromEntries(state.assignments.map((a) => [a.id, riskOf(a, state, getNow())])),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state],
  );

  const fixed: FixedEvent[] = useMemo(
    () =>
      allFixedEvents(state, new Date(now.getTime() - 60 * 86400000), new Date(now.getTime() + 120 * 86400000)).filter(
        (e) => e.title !== "수면",
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.fixedEvents, state.unavailable],
  );
  const realSlots = state.slots.filter((s) => s.assignmentId !== "history");

  const events: EventInput[] = useMemo(() => {
    if (view === "month") {
      const out: EventInput[] = fixed.map((e) => ({
        id: `fx:${e.id}`,
        title: e.title,
        start: e.start,
        end: e.end,
        display: "block",
        classNames: [`ev-${catOfFixed(e.kind)}`],
      }));
      const seen = new Set<string>();
      for (const s of realSlots) {
        const k = `${s.assignmentId}|${dayKey(new Date(s.start))}`;
        if (seen.has(k)) continue;
        seen.add(k);
        out.push({
          id: s.id,
          title: s.title,
          start: s.start,
          end: s.end,
          display: "block",
          classNames: [s.done ? "ev-done" : "ev-task"],
        });
      }
      for (const a of state.assignments) {
        out.push({ id: `due:${a.id}`, title: a.title, start: dayKey(new Date(a.dueAt)), allDay: true, display: "block", classNames: ["ev-due"] });
      }
      return out;
    }
    const wk: EventInput[] = fixed.map((e) => ({
      id: `fx:${e.id}`,
      title: e.title,
      start: e.start,
      end: e.end,
      display: "block",
      classNames: [`ev-${catOfFixed(e.kind)}`],
    }));
    for (const s of realSlots) {
      wk.push({
        id: s.id,
        title: s.title,
        start: s.start,
        end: s.end,
        display: "block",
        classNames: [s.done ? "ev-done" : "ev-task", ...(s.missed ? ["fc-missed"] : [])],
      });
    }
    return wk;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, fixed, state.slots, state.assignments, risks]);

  // 선택한 날의 목록
  const items: Item[] = useMemo(() => {
    const list: Item[] = [];
    for (const e of fixed) if (dayKey(new Date(e.start)) === day) list.push({ key: `fx${e.id}`, start: e.start, end: e.end, title: e.title, cat: catOfFixed(e.kind) });
    for (const s of realSlots)
      if (dayKey(new Date(s.start)) === day) {
        const a = state.assignments.find((x) => x.id === s.assignmentId);
        list.push({ key: s.id, start: s.start, end: s.end, title: s.title, cat: "task", slot: s, dueIn: a ? dDay(a.dueAt, now) : undefined });
      }
    for (const a of state.assignments)
      if (dayKey(new Date(a.dueAt)) === day) list.push({ key: `due${a.id}`, start: a.dueAt, end: a.dueAt, title: `${a.title} 마감`, cat: "due" });
    return list.sort((x, y) => new Date(x.start).getTime() - new Date(y.start).getTime());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fixed, state.slots, state.assignments, day]);

  if (!state.profile) return <main className="app muted">불러오는 중…</main>;

  // 주간: 보고 있는 주의 일정에 맞춰 주말 칸·시간 범위를 정한다 (기본 월~금 9~22시)
  const weekRange = (() => {
    const ws = startOfWeek(cursor);
    const we = new Date(ws.getTime() + 7 * 86400000);
    let lo = 9, hi = 22, weekend = false, count = 0;
    for (const e of events) {
      if (!e.start || !e.end || e.allDay) continue;
      const st = new Date(e.start as string), en = new Date(e.end as string);
      if (en <= ws || st >= we) continue;
      count++;
      const d = st.getDay();
      if (d === 0 || d === 6) weekend = true;
      lo = Math.min(lo, st.getHours());
      const endH = en.getDate() !== st.getDate() ? 24 : en.getHours() + (en.getMinutes() > 0 ? 1 : 0);
      hi = Math.max(hi, endH);
    }
    const today = now.getDay();
    if (now >= ws && now < we && (today === 0 || today === 6)) weekend = true;
    return { lo, hi: Math.min(24, hi), weekend, count };
  })();

  const dayDate = new Date(`${day}T00:00:00`);
  const title =
    view === "month"
      ? `${cursor.getFullYear()}년 ${cursor.getMonth() + 1}월`
      : (() => {
          const w = weekDays(cursor);
          const last = w[weekRange.weekend ? 6 : 4];
          return `${w[0].getMonth() + 1}월 ${w[0].getDate()}일 – ${last.getMonth() === w[0].getMonth() ? "" : `${last.getMonth() + 1}월 `}${last.getDate()}일`;
        })();

  function move(dir: -1 | 1) {
    const d = new Date(cursor);
    if (view === "month") d.setMonth(d.getMonth() + dir, 1);
    else d.setDate(d.getDate() + dir * 7);
    setCursor(d);
  }

  const valid = f.title.trim() !== "" && f.end > f.start && (f.repeat === "weekly" ? f.days.length > 0 : f.date !== "");

  async function addEvent() {
    if (!valid) return;
    setBusy(true);
    try {
      if (f.repeat === "weekly") {
        await app.addUnavailable({ label: f.title.trim(), days: f.days, start: f.start, end: f.end, kind: f.kind }, { propose: true });
      } else {
        await app.addFixedEvent({
          title: f.title.trim(),
          kind: f.kind,
          start: new Date(`${f.date}T${f.start}:00`).toISOString(),
          end: new Date(`${f.date}T${f.end}:00`).toISOString(),
        }, { propose: true });
      }
      setAdding(false);
      setF({ ...f, title: "", days: [], date: "" });
      // 진행 중인 과제가 있으면 바뀐 시간표 기준으로 복구 제안을 보여 준다 (조모임 시연 흐름)
      if (!app.serverMode && state.assignments.length > 0) {
        await new Promise((r) => setTimeout(r, 120));
        await app.proposeReschedule();
      }
    } finally {
      setBusy(false);
    }
  }

  // AI 일정 브리핑 (서버 GET /dashboard 의 briefing). 주간 보기 위에 보여 준다
  const briefing = state.serverHome?.briefing ?? null;
  const briefingSlot = briefing?.block_id != null ? state.slots.find((x) => x.id === String(briefing.block_id)) : undefined;
  async function replan() {
    setReplanning(true);
    try {
      await app.proposeReschedule();
    } finally {
      setReplanning(false);
    }
  }

  return (
    <main className="app">
      <div className="row between">
        <h1 style={{ fontSize: 22 }}>캘린더</h1>
        <button className="icon-btn" aria-label="알림" disabled>
          <Icon name="bell" />
        </button>
      </div>

      <div className="row between" style={{ margin: "2px 2px 12px" }}>
        <div className="row">
          <button className="icon-btn" aria-label="이전" onClick={() => move(-1)}>‹</button>
          <b style={{ fontSize: 18 }}>{title}</b>
          <button className="icon-btn" aria-label="다음" onClick={() => move(1)}>›</button>
        </div>
        <div className="seg2" role="tablist">
          <button role="tab" aria-selected={view === "month"} className={view === "month" ? "on" : ""} onClick={() => setView("month")}>월간</button>
          <button role="tab" aria-selected={view === "week"} className={view === "week" ? "on" : ""} onClick={() => setView("week")}>주간</button>
        </div>
      </div>
      {view === "week" && briefing && !briefingClosed && (
        <section className={`card briefing ${briefing.level}`} aria-label="AI 일정 브리핑">
          <div className="muted" style={{ fontSize: 13, fontWeight: 600 }}>AI 일정 브리핑</div>
          <b className="briefing-head">{briefing.headline}</b>
          <p className="muted" style={{ margin: "4px 0 0" }}>{briefing.message}</p>
          {briefing.action === "replan" && (
            <div className="row" style={{ marginTop: 12 }}>
              <button className="secondary" onClick={() => setBriefingClosed(true)}>괜찮아요</button>
              <button disabled={replanning} onClick={replan}>{replanning ? "다시 짜는 중…" : "일정 다시 짜기"}</button>
            </div>
          )}
          {briefing.action === "check_blocks" && briefingSlot && (
            <div className="row" style={{ marginTop: 12 }}>
              <button onClick={() => app.toggleSlot(briefingSlot.id)}>완료했어요</button>
              <button className="secondary" onClick={() => app.markMissed(briefingSlot.id)}>못 했어요</button>
            </div>
          )}
        </section>
      )}

      <section className="card cal-card">
        {view === "week" && (
          <div className="row between" style={{ margin: "10px 6px 6px" }}>
            <b style={{ fontSize: 18 }}>{startOfWeek(cursor).getTime() === startOfWeek(now).getTime() ? "이번 주" : `${startOfWeek(cursor).getMonth() + 1}월 ${startOfWeek(cursor).getDate()}일 주`} 시간표</b>
            <span className="muted">{weekRange.lo}시 – {weekRange.hi}시</span>
          </div>
        )}
        <CalendarView
          events={events}
          now={now}
          mode={view}
          date={cursor}
          selectedDay={day}
          weekends={weekRange.weekend}
          minHour={weekRange.lo}
          maxHour={weekRange.hi}
          onSelect={(id) => {
            if (id.startsWith("fx:") || id.startsWith("due:")) return setSelected(null);
            setSelected(id);
            const s = state.slots.find((x) => x.id === id);
            if (s) setDay(dayKey(new Date(s.start)));
          }}
          onDateClick={(d) => {
            setDay(dayKey(d));
            setSelected(null);
          }}
        />
        {view === "week" && weekRange.count === 0 && (
          <p className="muted center" style={{ margin: "8px 0 0", fontSize: 13 }}>이번 주에는 일정이 없어요. 과제를 추가하거나 마이페이지에서 수업을 등록해 보세요.</p>
        )}
        <div className="legend">
          <span><i style={{ background: "#3b82f6" }} />과제</span>
          <span><i style={{ background: "#6c5ce7" }} />수업</span>
          <span><i style={{ background: "#1f9d6b" }} />개인</span>
          <span><i style={{ background: "#e0433a" }} />마감</span>
        </div>
      </section>

      {view === "week" && (
        // 학점 카드: 시연용 고정값 (학사 연동 없음)
        <section className="card grade-card" aria-label="학점">
          <b>학점</b>
          <div className="grade-grid">
            <div>
              <span className="muted">평균 학점</span>
              <span><b className="accent big">4.33</b><small className="muted"> / 4.5</small></span>
            </div>
            <div>
              <span className="muted">취득 학점</span>
              <span><b className="big">36</b><small className="muted"> / 150</small></span>
            </div>
          </div>
        </section>
      )}

      <section className="card day-card">
        <div className="row between">
          <b style={{ fontSize: 18 }}>
            {dayDate.getMonth() + 1}월 {dayDate.getDate()}일 {WEEK[dayDate.getDay()]}요일
          </b>
          <button
            className="link-btn"
            onClick={() => {
              setF({ ...f, repeat: "once", date: day });
              setAdding(true);
            }}
          >
            + 일정 추가
          </button>
        </div>
        {items.length === 0 && <p className="muted" style={{ margin: "12px 0 0" }}>이 날은 일정이 없어요.</p>}
        {items.map((it) => (
          <div key={it.key} className={`day-item cat-${it.cat}${it.slot?.id === selected ? " picked" : ""}`}>
            <div className="di-time">
              <span>{fmtTime(it.start)}</span>
              {it.cat !== "due" && <span className="muted">{fmtTime(it.end)}</span>}
            </div>
            <span className="di-bar" />
            <div className="di-body">
              <b className={it.slot?.done ? "strike" : ""}>{it.title}</b>
              <div className="di-sub">
                <span className="muted">{CAT_LABEL[it.cat]}</span>
                {it.dueIn !== undefined && it.dueIn <= 3 && <span className="pill hot-soft">{dDayLabel(it.dueIn)}</span>}
                {it.slot?.missed && <span className="muted">못 함</span>}
              </div>
              {it.slot && !it.slot.done && !it.slot.missed && (
                <div className="di-actions">
                  <button className="link-btn" onClick={() => app.toggleSlot(it.slot!.id)}>완료</button>
                  <button className="link-btn gray" onClick={() => app.markMissed(it.slot!.id)}>못 했어요</button>
                </div>
              )}
              {it.slot?.done && (
                <div className="di-actions">
                  <button className="link-btn gray" onClick={() => app.toggleSlot(it.slot!.id)}>완료 취소</button>
                </div>
              )}
            </div>
            {it.slot && !it.slot.done && (
              <button className="focus-btn" disabled aria-label="같이 집중 (준비 중)">
                <Icon name="users" /> 같이 집중
              </button>
            )}
          </div>
        ))}
      </section>

      <h2>내 시간표</h2>
      {state.unavailable.map((u) => (
        <div key={u.id} className="card row between">
          <span>
            <b>{u.label}</b>
            <span className="muted"> · {u.days.length === 7 ? "매일" : DAY_ORDER.filter((d) => u.days.includes(d)).map((d) => DAY_LABELS[d]).join("·")} {u.start}~{u.end}</span>
          </span>
          <button className="link-danger" onClick={() => app.removeUnavailable(u.id)}>삭제</button>
        </div>
      ))}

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
    </main>
  );
}
