"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useRequireProfile } from "@/components/useRequireProfile";
import WizardHeader from "@/components/WizardHeader";
import { fmtDate, getNow } from "@/lib/time";
import { parseNotice, type ParsedNotice } from "@/lib/parseNotice";
import { ASSIGNMENT_TYPE_LABEL } from "@/lib/labels";
import type { AssignmentType } from "@/types";

const WIZARD_KEY = "deadline-nav:wizard";

// TODO(⑧): 강의계획서·시간표 불러오기가 생기면 실제 추천 과제로 교체. 지금은 와이어프레임 예시 데이터
const SUGGESTIONS: { title: string; course: string; dueInDays: number; type: AssignmentType; ph: string }[] = [
  { title: "운영체제 보고서 초안", course: "운영체제", dueInDays: 4, type: "report", ph: "문서" },
  { title: "디자인 발표 슬라이드", course: "미디어 디자인", dueInDays: 5, type: "presentation", ph: "슬라이드" },
  { title: "메모리 관리 기법 정리", course: "운영체제", dueInDays: 7, type: "other", ph: "메모" },
];

/** 과제 추가 1/3: 추천 과제에서 고르거나 직접 입력 */
export default function NewTaskStep1() {
  const app = useRequireProfile();
  const router = useRouter();
  const [now, setNow] = useState<Date | null>(null);
  const [selected, setSelected] = useState<number | null>(0);
  const [custom, setCustom] = useState("");
  const [notice, setNotice] = useState("");
  const [showNotice, setShowNotice] = useState(false);
  const [parsed, setParsed] = useState<ParsedNotice | null>(null);

  useEffect(() => setNow(getNow()), []);
  if (!app.state.profile || !now) return <main className="app muted">불러오는 중…</main>;

  const due = (days: number) => {
    const d = new Date(now);
    d.setDate(d.getDate() + days);
    d.setHours(23, 59, 0, 0);
    return d;
  };
  const canNext = !!parsed || custom.trim() !== "" || selected !== null;

  function next() {
    const params = new URLSearchParams();
    if (parsed) {
      params.set("title", parsed.title);
      params.set("type", parsed.type);
      if (parsed.due) params.set("due", parsed.due.toISOString());
      if (parsed.description) params.set("desc", parsed.description);
    } else if (custom.trim()) {
      params.set("title", custom.trim());
    } else if (selected !== null) {
      const s = SUGGESTIONS[selected];
      params.set("title", s.title);
      params.set("due", due(s.dueInDays).toISOString());
      params.set("type", s.type);
    }
    try {
      window.sessionStorage.removeItem(WIZARD_KEY);
    } catch {
      /* 무시 */
    }
    router.push(`/tasks/new/info?${params.toString()}`);
  }

  return (
    <main className="app has-cta">
      <WizardHeader step={1} />
      <h1>어떤 과제를 추가할까요?</h1>
      <p className="muted">추천 과제에서 고르거나 직접 입력해요.</p>

      <h2>추천 과제</h2>
      {SUGGESTIONS.map((s, i) => (
        <button
          key={s.title}
          className={`opt-card${selected === i && !custom.trim() ? " on" : ""}`}
          onClick={() => {
            setSelected(i);
            setCustom("");
            setParsed(null);
          }}
          aria-pressed={selected === i && !custom.trim()}
        >
          <span className="ph">{s.ph}</span>
          <span className="txt">
            <b>{s.title}</b>
            <span className="muted">
              {s.course} · {fmtDate(due(s.dueInDays)).replace(/\(.\)/, "").replace("/", "월 ")}일 마감
            </span>
          </span>
          <span className="radio" />
        </button>
      ))}

      <h2>추가 입력</h2>
      <input
        value={custom}
        onChange={(e) => {
          setCustom(e.target.value);
          if (e.target.value.trim()) {
            setSelected(null);
            setParsed(null);
          }
        }}
        placeholder="과제명을 입력해 주세요"
        aria-label="과제명 직접 입력"
      />

      <button className="link-btn" style={{ marginTop: 14 }} onClick={() => setShowNotice(!showNotice)}>
        {showNotice ? "공지 붙여넣기 닫기" : "LMS 공지에서 가져오기"}
      </button>
      {showNotice && (
        <div style={{ marginTop: 8 }}>
      <textarea
        value={notice}
        onChange={(e) => {
          setNotice(e.target.value);
          setParsed(null);
        }}
        rows={4}
        placeholder="LMS 과제 공지를 그대로 붙여넣으면 제목, 유형, 마감을 찾아 줄게요"
        aria-label="공지 붙여넣기"
      />
      <button
        className="secondary"
        style={{ marginTop: 8 }}
        disabled={!notice.trim()}
        onClick={() => {
          setParsed(parseNotice(notice, getNow()));
          setSelected(null);
          setCustom("");
        }}
      >
        공지로 채우기
      </button>
      {parsed && (
        <div className="card" style={{ marginTop: 10 }}>
          <b>{parsed.title}</b>
          <div className="muted">
            {ASSIGNMENT_TYPE_LABEL[parsed.type]} · {parsed.due ? `${fmtDate(parsed.due)} ${String(parsed.due.getHours()).padStart(2, "0")}:${String(parsed.due.getMinutes()).padStart(2, "0")} 마감` : "마감 미확인"}
          </div>
          {parsed.warnings.map((w) => (
            <div key={w} className="note">{w}</div>
          ))}
        </div>
      )}

        </div>
      )}

      <div className="cta-bar">
        <div className="inner">
          <button disabled={!canNext} onClick={next}>
            다음
          </button>
        </div>
      </div>
    </main>
  );
}
