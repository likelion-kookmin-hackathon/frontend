"use client";
import FullCalendar from "@fullcalendar/react";
import timeGridPlugin from "@fullcalendar/timegrid";
import dayGridPlugin from "@fullcalendar/daygrid";
import interactionPlugin from "@fullcalendar/interaction";
import koLocale from "@fullcalendar/core/locales/ko";
import type { EventClickArg, EventInput } from "@fullcalendar/core";

interface Props {
  events: EventInput[];
  now: Date;
  onSelect: (eventId: string) => void;
}

/** 주간 캘린더 (⑨). 이벤트 색·텍스트는 부모(calendar 페이지)에서 만든 events 로 결정 */
export default function CalendarView({ events, now, onSelect }: Props) {
  return (
    <FullCalendar
      plugins={[timeGridPlugin, dayGridPlugin, interactionPlugin]}
      initialView="timeGridWeek"
      initialDate={now}
      now={now}
      nowIndicator
      locale={koLocale}
      headerToolbar={{ left: "prev,next today", center: "title", right: "timeGridWeek,timeGridDay" }}
      allDaySlot={false}
      slotMinTime="08:00:00"
      slotMaxTime="24:00:00"
      displayEventTime={false}
      dayHeaderFormat={{ weekday: "narrow", day: "numeric" }}
      titleFormat={{ month: "long", day: "numeric" }}
      slotLabelFormat={{ hour: "numeric", hour12: false }}
      expandRows
      height="auto"
      events={events}
      eventClick={(arg: EventClickArg) => onSelect(arg.event.id)}
    />
  );
}
