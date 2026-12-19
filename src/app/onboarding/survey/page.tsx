"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import OnbHeader from "@/components/OnbHeader";
import Icon from "@/components/Icon";
import { useApp } from "@/lib/store";
import { api } from "@/lib/api";
import { FOCUS_MIN_BY_INDEX, ONB_KEY, PREFERRED_TIME_BY_INDEX } from "@/lib/labels";
import type { Course, SurveyAnswers } from "@/types";

const QUESTIONS: { key: keyof SurveyAnswers; title: string; sub: string; options: string[] }[] = [
  { key: "startTiming", title: "과제를 보통\n언제 시작하나요?", sub: "과제가 나왔을 때를 떠올려 보세요.", options: ["나오자마자", "일주일 전", "1~2일 전", "당일"] },
  { key: "planKeeping", title: "세운 계획을\n얼마나 지키나요?", sub: "솔직하게 골라 주세요. 정답은 없어요.", options: ["대부분 지켜요", "절반쯤 지켜요", "거의 못 지켜요"] },
  { key: "revising", title: "제출 직전까지\n계속 고치는 편인가요?", sub: "", options: ["그런 편이에요", "가끔 그래요", "아니에요"] },
  { key: "preferredTime", title: "주로 언제\n작업하나요?", sub: "이 시간대에 작업을 먼저 넣어 드려요.", options: ["오전", "오후", "밤", "새벽"] },
  { key: "focus", title: "한 번에 얼마나\n집중하나요?", sub: "작업을 이 길이로 나눠 드려요.", options: ["30분", "1시간", "2시간 이상"] },
];

interface Base {
  gender?: "female" | "male" | null;
  nickname: string;
  school?: string;
  major: string;
  grade?: number;
  courses?: Course[];
}

/** 온보딩 작업 성향 설문 5문항 (한 화면에 한 문항, 고르면 자동으로 다음) */
export default function OnbSurvey() {
  const app = useApp();
  const router = useRouter();
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState<Partial<SurveyAnswers>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const base = useRef<Base | null>(null);
  const [ok, setOk] = useState(false);

  // 앞 단계 입력(없으면 이미 저장된 프로필)을 가져온다. 둘 다 없으면 처음으로
  useEffect(() => {
    if (!app.ready) return;
    try {
      const raw = window.sessionStorage.getItem(ONB_KEY);
      if (raw) base.current = JSON.parse(raw) as Base;
    } catch {
      /* 무시 */
    }
    if (!base.current && app.state.profile) {
      const p = app.state.profile;
      base.current = { gender: p.gender, nickname: p.nickname, school: p.school, major: p.major, grade: p.grade };
    }
    if (!base.current) router.replace("/onboarding");
    else setOk(true);
  }, [app.ready, app.state.profile, router]);

  if (!ok) return <main className="app muted">불러오는 중…</main>;
  const q = QUESTIONS[i];
  const cur = answers[q.key];
  const last = i === QUESTIONS.length - 1;

  function pick(idx: number) {
    const next = { ...answers, [q.key]: idx } as Partial<SurveyAnswers>;
    setAnswers(next);
    if (!last) window.setTimeout(() => setI((x) => Math.min(x + 1, QUESTIONS.length - 1)), 220);
  }

  async function submit() {
    const b = base.current;
    if (!b) return;
    setBusy(true);
    setError("");
    try {
      const a = answers as SurveyAnswers;
      const res = await api.classify(a);
      app.setProfile({
        gender: b.gender ?? null,
        nickname: b.nickname,
        major: b.major,
        school: b.school,
        grade: b.grade,
        courses: b.courses,
        dailyHours: 3,
        preferredTime: PREFERRED_TIME_BY_INDEX[a.preferredTime],
        focusMinutes: FOCUS_MIN_BY_INDEX[a.focus],
        answers: a,
        primaryType: res.primaryType,
        secondaryType: res.secondaryType,
        typeSummary: res.summary,
      });
      // 고른 수업은 매주 반복되는 "수업" 일정으로 캘린더에 추가 (실패해도 온보딩은 계속)
      for (const c of b.courses ?? []) {
        const [h, m] = c.start.split(":").map(Number);
        const endMin = h * 60 + m + 90;
        const end = `${String(Math.floor(endMin / 60) % 24).padStart(2, "0")}:${String(endMin % 60).padStart(2, "0")}`;
        void app.addUnavailable({ label: c.name, days: c.days, start: c.start, end, kind: "class" });
      }
      try {
        window.sessionStorage.removeItem(ONB_KEY);
      } catch {
        /* 무시 */
      }
      router.push("/onboarding/result");
    } catch (e) {
      setError(e instanceof Error ? e.message : "분석에 실패했어요. 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="app onb">
      <OnbHeader step={i + 1} total={QUESTIONS.length} label="작업 성향" onBack={() => (i === 0 ? router.back() : setI(i - 1))} />
      {i === 0 && <span className="onb-badge">작업 성향 알아보기 · 1분이면 끝나요</span>}
      <h1 className="onb-title" style={{ whiteSpace: "pre-line" }}>{q.title}</h1>
      {q.sub && <p className="onb-sub">{q.sub}</p>}

      <div className="opt-list">
        {q.options.map((o, idx) => (
          <button key={o} className={`opt${cur === idx ? " on" : ""}`} onClick={() => pick(idx)} aria-pressed={cur === idx}>
            <span>{o}</span>
            {cur === idx && <span className="ck"><Icon name="check" /></span>}
          </button>
        ))}
      </div>

      {error && <p className="error">{error}</p>}
      <div className="onb-bottom">
        <button className="onb-cta" disabled={cur === undefined || busy} onClick={last ? submit : () => setI(i + 1)}>
          {last ? (busy ? "분석하는 중…" : "결과 보기") : "다음"}
        </button>
        {!last && <span className="onb-foot">고르면 바로 다음 질문으로 넘어가요</span>}
      </div>
    </main>
  );
}
