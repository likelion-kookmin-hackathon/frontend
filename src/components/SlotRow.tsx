"use client";
import type { Slot } from "@/types";
import { fmtDate, fmtMin, fmtTime, getNow, slotMinutes } from "@/lib/time";

interface Props {
  slot: Slot;
  assignmentTitle?: string;
  showDate?: boolean;
  onToggle?: (id: string) => void;
  onMissed?: (id: string) => void;
}

/** 작업 한 줄 (체크박스 D-03, "못 했어요" 버튼) */
export default function SlotRow({ slot, assignmentTitle, showDate, onToggle, onMissed }: Props) {
  const cls = `card slot${slot.done ? " done" : ""}${slot.missed ? " missed" : ""}`;
  return (
    <div className={cls}>
      <div className="row between">
        <label className="row">
          <input
            type="checkbox"
            checked={slot.done}
            onChange={() => onToggle?.(slot.id)}
            disabled={!onToggle}
            aria-label={`${slot.title} 완료`}
          />
          <span>
            <span className="slot-title">{slot.title}</span>
            <br />
            <span className="muted">
              {assignmentTitle ? `${assignmentTitle} · ` : ""}
              {showDate ? `${fmtDate(slot.start)} ` : ""}
              {fmtTime(slot.start)}–{fmtTime(slot.end)} ({fmtMin(slotMinutes(slot))})
            </span>
          </span>
        </label>
        {onMissed && !slot.done && !slot.missed && new Date(slot.start) <= getNow() && (
          <button className="secondary small" onClick={() => onMissed(slot.id)}>
            못 했어요
          </button>
        )}
        {slot.missed && <span className="muted">못 함</span>}
      </div>
    </div>
  );
}
