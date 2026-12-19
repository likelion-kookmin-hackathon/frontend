"use client";
import { useEffect, useRef } from "react";
import FullCalendar from "@fullcalendar/react";
import timeGridPlugin from "@fullcalendar/timegrid";
import dayGridPlugin from "@fullcalendar/daygrid";
import interactionPlugin from "@fullcalendar/interaction";
import koLocale from "@fullcalendar/core/locales/ko";
import type { EventClickArg, EventInput } from "@fullcalendar/core";
import { dayKey } from "@/lib/time";

const WEEK = ["일", "월", "화", "수", "목", "금", "토"];

interface Props {
  events: EventInput[];
  now: Date;
  mode: "month" | "week"; // 월간 달력 / 주간 시간표
  date: Date; // 보고 있는 날짜 (이전/다음 버튼은 부모가 관리)
  selectedDay: string; // "YYYY-MM-DD"
  onSelect: (eventId: string) => void;
  onDateClick?: (date: Date) => void;
  /** 주간: 토·일 칸 표시 */
  weekends?: boolean;
  /** 주간: 표시 시간 범위 (시) */
  minHour?: number;
  maxHour?: number;
}

/** FullCalendar 래퍼. 헤더(월 이동, 월간/주간)는 부모가 그리고, 이 컴포넌트는 본문만 그린다 */
export default function CalendarView({ events, now, mode, date, selectedDay, onSelect, onDateClick, weekends = false, minHour = 9, maxHour = 22 }: Props) {
  const ref = useRef<FullCalendar>(null);
  useEffect(() => {
    ref.current?.getApi().gotoDate(date);
  }, [date]);

  return (
    <FullCalendar
      ref={ref}
      // 주말·시간 범위가 바뀌면 옵션을 고치지 않고 새로 그린다 (렌더 중 flushSync 경고 방지)
      key={`${mode}-${weekends}-${minHour}-${maxHour}`}
      plugins={[timeGridPlugin, dayGridPlugin, interactionPlugin]}
      initialView={mode === "month" ? "dayGridMonth" : "timeGridWeek"}
      initialDate={date}
      now={now}
      nowIndicator
      locale={koLocale}
      headerToolbar={false}
      allDaySlot={false}
      fixedWeekCount={false}
      dayMaxEvents={3}
      moreLinkContent={(a) => `+${a.num}`}
      dayCellContent={mode === "month" ? (a) => String(a.date.getDate()) : undefined}
      dayCellClassNames={(a) => (dayKey(a.date) === selectedDay ? ["sel"] : [])}
      firstDay={mode === "month" ? 0 : 1}
      weekends={mode === "month" || weekends}
      dayHeaderFormat={{ weekday: "narrow" }}
      dayHeaderContent={
        mode === "week"
          ? (a) => (
              <div className="wh">
                <span>{WEEK[a.date.getDay()]}</span>
                <b>{a.date.getDate()}</b>
              </div>
            )
          : undefined
      }
      slotMinTime={`${String(minHour).padStart(2, "0")}:00:00`}
      slotMaxTime={`${String(maxHour).padStart(2, "0")}:00:00`}
      slotDuration="01:00:00"
      slotLabelInterval="01:00:00"
      slotLabelFormat={{ hour: "numeric", hour12: false }}
      displayEventTime={false}
      eventContent={
        mode === "week"
          ? (a) => (
              <div className="wev">
                <b>{a.event.title}</b>
                <span>{a.event.start ? `${String(a.event.start.getHours()).padStart(2, "0")}:${String(a.event.start.getMinutes()).padStart(2, "0")}` : ""}</span>
              </div>
            )
          : undefined
      }
      height="auto"
      events={events}
      eventClick={(arg: EventClickArg) => onSelect(arg.event.id)}
      dateClick={(arg) => onDateClick?.(arg.date)}
    />
  );
}
