"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/components/Icon";
import Toggle from "@/components/Toggle";
import { useApp } from "@/lib/store";
import { PERSONA_INFO } from "@/lib/labels";
import { getNow } from "@/lib/time";
import { type FocusBg, fmtDuration, recommendedFocus, saveFocus, totalMinutes } from "@/lib/focus";

const FOCUS_OPTS = [25, 50, 90] as const;
const BREAK_OPTS = [5, 10, 15] as const;
const BGS: { id: FocusBg; label: string }[] = [
  { id: "campfire", label: "캠프파이어" },
  { id: "library", label: "도서관" },
  { id: "cafe", label: "카페" },
  { id: "rain", label: "빗소리 방" },
];

/** 집중 타이머 설정 시트 (피그마 iPhone 16 - 16). [집중 시작하기] → /focus */
export default function TimerSheet({ onClose }: { onClose: () => void }) {
  const { state } = useApp();
  const router = useRouter();
  const p = state.profile;
  const rec = recommendedFocus(p?.focusMinutes);

  // 집중할 작업 후보: 아직 안 끝난 예정 작업 (가까운 순)
  const candidates = useMemo(() => {
    const now = getNow().getTime();
    return state.slots
      .filter((s) => !s.done && !s.missed && !s.replanned && new Date(s.end).getTime() >= now)
      .sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime())
      .map((s) => ({
        key: s.id,
        assignmentId: s.assignmentId,
        assignmentTitle: state.assignments.find((a) => a.id === s.assignmentId)?.title ?? "과제",
        taskTitle: s.title,
      }))
      .filter((c, i, xs) => xs.findIndex((x) => x.assignmentTitle === c.assignmentTitle && x.taskTitle === c.taskTitle) === i);
  }, [state.slots, state.assignments]);

  const [pick, setPick] = useState(0);
  const [changing, setChanging] = useState(false);
  const [focusMin, setFocusMin] = useState<number>(rec);
  const [custom, setCustom] = useState(false);
  const [breakMin, setBreakMin] = useState(10);
  const [rounds, setRounds] = useState(2);
  const [bg, setBg] = useState<FocusBg>("campfire");
  const [sound, setSound] = useState(true);
  const [dnd, setDnd] = useState(true);

  const target = candidates[pick] ?? { key: "free", assignmentId: undefined, assignmentTitle: "자유 집중", taskTitle: "과제 없이 집중" };
  const total = totalMinutes({ focusMin, breakMin, rounds });

  function start() {
    saveFocus({
      assignmentTitle: target.assignmentTitle,
      taskTitle: target.taskTitle,
      assignmentId: target.assignmentId,
      focusMin,
      breakMin,
      rounds,
      background: bg,
      sound,
      dnd,
    });
    router.push("/focus");
  }

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <section className="sheet" role="dialog" aria-label="타이머 설정" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <div className="row between">
          <h2 className="sheet-title">타이머 설정</h2>
          <button className="icon-btn" aria-label="닫기" onClick={onClose}><Icon name="close" /></button>
        </div>

        <div className="ts-target">
          <span className="ti"><Icon name="doc" /></span>
          <span className="tt">
            <small className="muted">집중할 과제</small>
            <b>{target.assignmentTitle} · {target.taskTitle}</b>
          </span>
          {candidates.length > 1 && <button className="link-btn" onClick={() => setChanging(!changing)}>변경</button>}
        </div>
        {changing && (
          <div className="ts-pick">
            {candidates.map((c, i) => (
              <button key={c.key} className={i === pick ? "on" : ""} onClick={() => { setPick(i); setChanging(false); }}>
                {c.assignmentTitle} · {c.taskTitle}
              </button>
            ))}
          </div>
        )}

        <div className="ts-label row between">
          <b>집중 시간</b>
          {p && <small className="muted">{PERSONA_INFO[p.primaryType].name} 추천 {rec}분</small>}
        </div>
        <div className="seg">
          {FOCUS_OPTS.map((m) => (
            <button key={m} className={!custom && focusMin === m ? "on" : ""} onClick={() => { setCustom(false); setFocusMin(m); }}>{m}분</button>
          ))}
          <button className={custom ? "on" : ""} onClick={() => setCustom(true)}>직접</button>
        </div>
        {custom && (
          <div className="row" style={{ marginTop: 8, gap: 8 }}>
            <input type="number" className="soft" min={1} max={180} value={focusMin} aria-label="집중 시간 (분)"
              onChange={(e) => setFocusMin(Math.min(180, Math.max(1, Number(e.target.value) || 1)))} style={{ width: 100 }} />
            <span className="muted">분</span>
          </div>
        )}

        <div className="ts-label"><b>쉬는 시간</b></div>
        <div className="seg">
          {BREAK_OPTS.map((m) => (
            <button key={m} className={breakMin === m ? "on" : ""} onClick={() => setBreakMin(m)}>{m}분</button>
          ))}
        </div>

        <div className="ts-label"><b>반복</b></div>
        <div className="ts-stepper">
          <button aria-label="반복 줄이기" disabled={rounds <= 1} onClick={() => setRounds(rounds - 1)}>−</button>
          <b>{rounds}회</b>
          <button aria-label="반복 늘리기" disabled={rounds >= 6} onClick={() => setRounds(rounds + 1)}>+</button>
        </div>

        <div className="ts-label"><b>집중 배경</b></div>
        <div className="ts-bgs">
          {BGS.map((b) => (
            <button key={b.id} className={bg === b.id ? "on" : ""} disabled={b.id !== "campfire"} onClick={() => setBg(b.id)} aria-pressed={bg === b.id}>
              <span className="thumb">
                {b.id === "campfire" ? <img src="/focus/campfire-thumb.jpg" alt="" /> : <small>준비 중</small>}
              </span>
              <small>{b.label}</small>
            </button>
          ))}
        </div>

        <div className="ts-toggle">
          <span className="ti"><Icon name="music" /></span>
          <span className="tt"><b>배경 소리</b><small className="muted">모닥불 소리</small></span>
          <Toggle on={sound} onChange={setSound} label="배경 소리" />
        </div>
        <div className="ts-toggle">
          <span className="ti"><Icon name="moon" /></span>
          <span className="tt"><b>방해 금지</b><small className="muted">집중하는 동안 알림을 꺼 둬요</small></span>
          <Toggle on={dnd} onChange={setDnd} label="방해 금지" />
        </div>

        <p className="ts-sum muted">
          {focusMin}분 집중 + {breakMin}분 휴식 × {rounds}회 · 총 {fmtDuration(total)}
        </p>
        <button className="onb-cta" onClick={start}>
          <Icon name="play" /> 집중 시작하기
        </button>
      </section>
    </div>
  );
}
