"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/lib/store";
import { api } from "@/lib/api";
import { FOCUS_MIN_BY_INDEX, PREFERRED_TIME_BY_INDEX, SURVEY } from "@/lib/labels";
import type { SurveyAnswers } from "@/types";

/** S-01 온보딩: 닉네임·전공(A-01), 하루 작업 가능 시간(A-05), 성향 설문 5문항(A-02) */
export default function Onboarding() {
  const { setProfile } = useApp();
  const router = useRouter();
  const [nickname, setNickname] = useState("");
  const [major, setMajor] = useState("");
  const [dailyHours, setDailyHours] = useState(3);
  const [answers, setAnswers] = useState<Partial<SurveyAnswers>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const complete = nickname.trim() && major.trim() && SURVEY.every((q) => answers[q.key] !== undefined);

  async function submit() {
    if (!complete) return;
    setLoading(true);
    setError("");
    try {
      const a = answers as SurveyAnswers;
      const res = await api.classify(a); // A-03 AI 유형 분석
      setProfile({
        nickname: nickname.trim(),
        major: major.trim(),
        dailyHours,
        preferredTime: PREFERRED_TIME_BY_INDEX[a.preferredTime],
        focusMinutes: FOCUS_MIN_BY_INDEX[a.focus],
        answers: a,
        primaryType: res.primaryType,
        secondaryType: res.secondaryType,
        typeSummary: res.summary,
      });
      router.push("/onboarding/result");
    } catch (e) {
      setError(e instanceof Error ? e.message : "분석에 실패했어요. 다시 시도해 주세요.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="app">
      <h1>나에게 맞는 일정 만들기</h1>
      <p className="muted">1분이면 끝나요. 답변으로 작업 방식에 맞는 일정을 짜줘요.</p>

      <div className="field">
        <label htmlFor="nick">닉네임</label>
        <input id="nick" value={nickname} onChange={(e) => setNickname(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="major">전공</label>
        <input id="major" value={major} onChange={(e) => setMajor(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="hours">하루에 과제에 쓸 수 있는 시간: {dailyHours}시간</label>
        <input id="hours" type="range" min={1} max={8} step={0.5} value={dailyHours} onChange={(e) => setDailyHours(Number(e.target.value))} />
      </div>

      {SURVEY.map((q) => (
        <fieldset key={q.key} className="field" style={{ border: 0, padding: 0 }}>
          <legend>{q.question}</legend>
          <div className="options">
            {q.options.map((opt, i) => (
              <label key={opt}>
                <input
                  type="radio"
                  name={q.key}
                  checked={answers[q.key] === i}
                  onChange={() => setAnswers((p) => ({ ...p, [q.key]: i }))}
                />
                {opt}
              </label>
            ))}
          </div>
        </fieldset>
      ))}

      {error && <p className="error">{error}</p>}
      <button className="full" disabled={!complete || loading} onClick={submit}>
        {loading ? "분석하는 중…" : "내 유형 확인하기"}
      </button>
    </main>
  );
}
