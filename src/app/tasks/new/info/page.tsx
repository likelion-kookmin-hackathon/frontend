"use client";
import { PREF_RANGE } from "@/lib/labels";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useRequireProfile } from "@/components/useRequireProfile";
import WizardHeader from "@/components/WizardHeader";
import { DAY_LABELS, DAY_ORDER, daysLabel } from "@/lib/recurring";
import { fmtMin, getNow, dayKey } from "@/lib/time";
import Icon from "@/components/Icon";
import { ASSIGNMENT_TYPE_LABEL } from "@/lib/labels";
import type { AssignmentType } from "@/types";

const WIZARD_KEY = "deadline-nav:wizard";


/** 아이콘 + 값 표시 박스. 실제 입력(date/time)은 투명하게 위에 겹쳐 둔다 */
function PickBox({ icon, text, type, value, onChange, label }: { icon: "calendar" | "clock"; text: string; type: "date" | "time"; value: string; onChange: (v: string) => void; label: string }) {
  return (
    <div className="pick-box">
      <Icon name={icon} />
      <span>{text}</span>
      <input
        type={type}
        value={value}
        aria-label={label}
        onChange={(e) => onChange(e.target.value)}
        onClick={(e) => (e.currentTarget as HTMLInputElement & { showPicker?: () => void }).showPicker?.()}
      />
    </div>
  );
}

const TYPE_CHIPS: { value: AssignmentType; label: string }[] = [
  { value: "report", label: "보고서" },
  { value: "presentation", label: "발표" },
  { value: "exam", label: "시험" },
  { value: "other", label: "기타" },
];

interface Form {
  title: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  type: AssignmentType;
  totalMin: number;
  mode: "daily" | "focus";
  request: string;
  notice?: string; // 1단계에서 붙여 넣은 공지 원문
}

export default function NewTaskStep2() {
  return (
    <Suspense fallback={<main className="app muted">불러오는 중…</main>}>
      <Step2 />
    </Suspense>
  );
}

/** 과제 추가 2/3: 과제 정보 입력 + 불가용 시간 -> AI 계획 만들기 */
function Step2() {
  const app = useRequireProfile();
  const router = useRouter();
  const params = useSearchParams();
  const profile = app.state.profile;

  const [form, setForm] = useState<Form | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [addLabel, setAddLabel] = useState("");
  const [addDays, setAddDays] = useState<number[]>([1, 3, 5]);
  const [addStart, setAddStart] = useState("18:00");
  const [addEnd, setAddEnd] = useState("22:00");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // 초기값: 1단계에서 넘어온 값 > 저장해 둔 입력값(다시 짜기로 돌아온 경우) > 기본값
  useEffect(() => {
    if (!profile || form) return;
    let saved: Form | null = null;
    try {
      const raw = window.sessionStorage.getItem(WIZARD_KEY);
      if (raw) saved = JSON.parse(raw) as Form;
    } catch {
      /* 무시 */
    }
    const dueParam = params.get("due");
    const d = dueParam ? new Date(dueParam) : (() => {
      const x = getNow();
      x.setDate(x.getDate() + 5);
      x.setHours(23, 59, 0, 0);
      return x;
    })();
    const pad = (n: number) => String(n).padStart(2, "0");
    const base: Form = {
      title: "",
      date: dayKey(d),
      time: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
      type: "report",
      totalMin: 240,
      mode: profile.primaryType === "crammer" ? "focus" : "daily",
      request: "",
    };
    const fromQuery: Partial<Form> = {};
    if (params.get("title")) fromQuery.title = params.get("title")!;
    if (params.get("type")) fromQuery.type = params.get("type") as AssignmentType;
    if (params.get("title")) {
      try {
        fromQuery.notice = window.sessionStorage.getItem("remind:notice") || undefined;
      } catch {
        /* 무시 */
      }
    }
    if (!params.get("title") && saved) setForm(saved);
    else setForm({ ...base, ...fromQuery });
  }, [profile, form, params]);

  if (!profile || !form) return <main className="app muted">불러오는 중…</main>;
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm({ ...form, [k]: v });

  function addBlock() {
    if (!addLabel.trim() || addDays.length === 0 || !addStart || !addEnd) return;
    app.addUnavailable({ label: addLabel.trim(), days: addDays, start: addStart, end: addEnd, kind: "etc" });
    setShowAdd(false);
    setAddLabel("");
  }

  async function submit() {
    if (!form || !profile || !form.title.trim()) return;
    setLoading(true);
    setError("");
    try {
      window.sessionStorage.setItem(WIZARD_KEY, JSON.stringify(form));
    } catch {
      /* 무시 */
    }
    try {
      await app.createDraft({
        title: form.title.trim(),
        description: form.request.trim() || undefined,
        sourceText: form.notice || undefined,
        dueAt: new Date(`${form.date}T${form.time}`).toISOString(),
        type: form.type,
        // 매일 조금씩: 내 유형 그대로(마감 몰입형이면 균등) / 한 번에 집중: 마감 몰입형 방식
        persona: form.mode === "focus" ? "crammer" : profile.primaryType === "crammer" ? "planner" : undefined,
        totalMin: form.totalMin,
      });
      router.push("/tasks/new/plan");
    } catch (e) {
      setError(e instanceof Error ? e.message : "계획을 만들지 못했어요. 다시 시도해 주세요.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="app has-cta">
      <WizardHeader step={2} />
      <h1>과제 정보를 입력해 주세요</h1>

      <div className="field">
        <label>마감 일시</label>
        <div className="row">
          <PickBox icon="calendar" type="date" label="마감 날짜" value={form.date} onChange={(v) => v && set("date", v)} text={`${Number(form.date.slice(5, 7))}월 ${Number(form.date.slice(8, 10))}일`} />
          <PickBox icon="clock" type="time" label="마감 시간" value={form.time} onChange={(v) => v && set("time", v)} text={form.time} />
        </div>
      </div>

      <div className="field">
        <label>과제 유형</label>
        <div className="chips">
          {[...TYPE_CHIPS, ...(TYPE_CHIPS.some((c) => c.value === form.type) ? [] : [{ value: form.type, label: ASSIGNMENT_TYPE_LABEL[form.type] }])].map((c) => (
            <button key={c.value} className={`chip${form.type === c.value ? " on" : ""}`} onClick={() => set("type", c.value)} aria-pressed={form.type === c.value}>
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <div className="field">
        <label>예상 소요 시간</label>
        <div className="stepper-input">
          <button aria-label="30분 줄이기" onClick={() => set("totalMin", Math.max(30, form.totalMin - 30))}>
            −
          </button>
          <span>{fmtMin(form.totalMin)}</span>
          <button aria-label="30분 늘리기" onClick={() => set("totalMin", Math.min(2400, form.totalMin + 30))}>
            +
          </button>
        </div>
      </div>

      <div className="field">
        <label>작업 방식</label>
        <div className="mode-cards">
          <button className={`mode-card${form.mode === "daily" ? " on" : ""}`} onClick={() => set("mode", "daily")} aria-pressed={form.mode === "daily"}>
            <Icon name="calendar" /> 매일 조금씩
          </button>
          <button className={`mode-card${form.mode === "focus" ? " on" : ""}`} onClick={() => set("mode", "focus")} aria-pressed={form.mode === "focus"}>
            <Icon name="clock" /> 한 번에 집중
          </button>
        </div>
      </div>

      <div className="field">
        <div className="row between">
          <label>
            선호 시간대 <span className="muted sub">· AI가 이 시간대에 맞춰 계획해요</span>
          </label>
        </div>
        <div className="card slim">
          <div className="un-row">
            <span className="pill cyan">매일</span>
            <b>{PREF_RANGE[profile.preferredTime]}</b>
            <span className="muted" style={{ marginLeft: "auto" }}>내 작업 성향</span>
          </div>
        </div>
      </div>

      <div className="field">
        <div className="row between">
          <label>
            바쁜 시간 <span className="muted sub">· AI가 이 시간은 피해서 계획해요</span>
          </label>
          <button className="link-btn" onClick={() => setShowAdd(!showAdd)}>
            + 추가
          </button>
        </div>
        <div className="card slim">
          {app.state.unavailable.length === 0 && <p className="muted" style={{ margin: 0 }}>등록된 시간이 없어요.</p>}
          {app.state.unavailable.map((b) => (
            <div key={b.id} className="un-row">
              <span className="pill pink">{daysLabel(b.days)}</span>
              <b>
                {b.start} – {b.end}
              </b>
              <span className="muted">{b.label}</span>
              <button className="x" aria-label={`${b.label} 삭제`} onClick={() => app.removeUnavailable(b.id)}>
                ×
              </button>
            </div>
          ))}
          {showAdd && (
            <div style={{ borderTop: "1px solid var(--line)", marginTop: 8, paddingTop: 12 }}>
              <input value={addLabel} onChange={(e) => setAddLabel(e.target.value)} placeholder="이름 (예: 아르바이트)" aria-label="불가용 시간 이름" style={{ marginBottom: 8 }} />
              <div className="row" style={{ marginBottom: 8, flexWrap: "wrap" }}>
                {DAY_ORDER.map((d) => (
                  <button
                    key={d}
                    className={`day-chip${addDays.includes(d) ? " on" : ""}`}
                    aria-pressed={addDays.includes(d)}
                    onClick={() => setAddDays(addDays.includes(d) ? addDays.filter((x) => x !== d) : [...addDays, d])}
                  >
                    {DAY_LABELS[d]}
                  </button>
                ))}
              </div>
              <div className="row" style={{ marginBottom: 8 }}>
                <input type="time" value={addStart} onChange={(e) => setAddStart(e.target.value)} aria-label="시작 시간" />
                <span>–</span>
                <input type="time" value={addEnd} onChange={(e) => setAddEnd(e.target.value)} aria-label="끝나는 시간" />
              </div>
              <button className="small" onClick={addBlock} disabled={!addLabel.trim() || addDays.length === 0}>
                추가하기
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="field">
        <label htmlFor="req">추가 요청</label>
        <textarea id="req" rows={2} value={form.request} onChange={(e) => set("request", e.target.value)} placeholder="EX) 마감 하루 전까지 끝내고 싶어요." />
      </div>

      {error && <p className="error">{error}</p>}
      <div className="cta-bar">
        <div className="inner">
          <button disabled={!form.title.trim() || loading} onClick={submit}>
            {loading ? "AI가 계획을 짜는 중…" : "다음"}
          </button>
        </div>
      </div>
    </main>
  );
}
