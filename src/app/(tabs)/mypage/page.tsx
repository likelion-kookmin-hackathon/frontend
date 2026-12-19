"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useRequireProfile } from "@/components/useRequireProfile";
import { ASSIGNMENT_TYPE_LABEL, PERSONA_INFO, PREFERRED_TIME_LABEL } from "@/lib/labels";
import type { AssignmentType } from "@/types";
import { ENV_SERVER, USE_MOCK, isForceMock, setForceMock } from "@/lib/api";
import { AUTH_ENABLED, signOut } from "@/lib/auth";
import { BASE, call } from "@/lib/backend";
import { getDemoNow, setDemoNow, toLocalInput, getNow } from "@/lib/time";

/** S-07 마이페이지: 유형 다시 보기(E-02), 정보 수정(E-03), 완료 피드백(분배 조정), 개발자 도구(데모용) */
export default function MyPage() {
  const app = useRequireProfile();
  const router = useRouter();
  const { state } = app;
  const [health, setHealth] = useState("");
  const [demo, setDemo] = useState(() => (getDemoNow() ? toLocalInput(new Date(getDemoNow()!)) : ""));
  if (!state.profile) return <main className="app muted">불러오는 중…</main>;
  const p = state.profile;
  const main = PERSONA_INFO[p.primaryType];

  return (
    <main className="app">
      <h1>마이페이지</h1>

      <h2>내 작업 유형</h2>
      <div className="card">
        <b>{main.emoji} {main.name}</b>
        <p className="muted">{main.trait}</p>
        <p>{p.typeSummary}</p>
        <p className="muted">선호 시간대 {PREFERRED_TIME_LABEL[p.preferredTime]} · 집중 {p.focusMinutes}분</p>
      </div>

      <h2>정보 수정</h2>
      <div className="field">
        <label htmlFor="nick">닉네임</label>
        <input id="nick" value={p.nickname} onChange={(e) => app.updateProfile({ nickname: e.target.value })} />
      </div>
      <div className="field">
        <label htmlFor="hours">하루 작업 가능 시간: {p.dailyHours}시간</label>
        <input id="hours" type="range" min={1} max={8} step={0.5} value={p.dailyHours} onChange={(e) => app.updateProfile({ dailyHours: Number(e.target.value) })} />
        <span className="muted">바꾼 뒤 홈에서 "AI 일정 재조정"을 누르면 반영돼요.</span>
      </div>

      <h2>나의 시간 보정 리포트</h2>
      {Object.keys(state.corrections).length === 0 ? (
        <p className="muted">과제를 끝내고 피드백을 남기면 유형별로 얼마나 더 걸리는지 알려 드려요.</p>
      ) : (
        (Object.entries(state.corrections) as [AssignmentType, number][]).map(([t, k]) => (
          <div key={t} className="card">
            <b>{ASSIGNMENT_TYPE_LABEL[t]}</b> 과제는{" "}
            {k > 1.05 ? `예상보다 ${k.toFixed(1)}배 걸려요` : k < 0.95 ? `예상보다 ${(1 / k).toFixed(1)}배 빨리 끝나요` : "예상과 비슷하게 끝나요"}
          </div>
        ))
      )}

      <h2>최근 계획은 어땠나요?</h2>
      <div className="row">
        <button className="secondary" onClick={() => app.setLoadFactor(state.loadFactor * 0.85)}>빡빡했어요</button>
        <button className="secondary" onClick={() => app.setLoadFactor(1)}>적당했어요</button>
        <button className="secondary" onClick={() => app.setLoadFactor(state.loadFactor * 1.15)}>여유로웠어요</button>
      </div>
      <p className="muted">하루 최대 작업량 배율: {state.loadFactor.toFixed(2)}배</p>

      {AUTH_ENABLED && (
        <button className="secondary" style={{ width: "100%", marginTop: 16 }} onClick={async () => { await signOut(); window.location.href = "/onboarding"; }}>
          로그아웃
        </button>
      )}

      <h2>개발자 도구</h2>
      <p className="muted">모드: {USE_MOCK ? "목데이터 (백엔드 없음)" : "실제 백엔드"}</p>
      {ENV_SERVER && (
        <div className="card" style={{ marginBottom: 12 }}>
          <b>서버 상태</b>
          <p className="muted" style={{ margin: "6px 0" }}>{BASE}</p>
          <div className="row">
            <button
              className="secondary"
              onClick={async () => {
                setHealth("확인 중…");
                try {
                  const r = await call("GET", "/health", undefined, { timeoutMs: 70000 });
                  setHealth(`정상 · 서버 시각 ${r.now}`);
                } catch (e) {
                  setHealth(e instanceof Error ? e.message : "실패");
                }
              }}
            >
              서버 확인
            </button>
            {!USE_MOCK && (
              <button className="secondary" onClick={() => app.refresh().catch((e) => setHealth(String(e.message ?? e)))}>
                다시 불러오기
              </button>
            )}
            <button
              className="secondary"
              onClick={() => {
                setForceMock(!isForceMock());
                window.location.reload();
              }}
            >
              {USE_MOCK ? "서버로 다시 전환" : "목 데이터로 전환"}
            </button>
          </div>
          {health && <p style={{ margin: "8px 0 0" }}>{health}</p>}
        </div>
      )}
      <div className="field">
        <label htmlFor="demo">데모용 현재 시각 고정</label>
        <div className="row">
          <input id="demo" type="datetime-local" value={demo} onChange={(e) => setDemo(e.target.value)} />
          <button className="secondary" onClick={() => { setDemoNow(demo ? new Date(demo).toISOString() : null); router.refresh(); window.location.reload(); }}>적용</button>
          <button className="secondary" onClick={() => { setDemoNow(null); window.location.reload(); }}>해제</button>
        </div>
        <span className="muted">지금: {toLocalInput(getNow())}</span>
      </div>
      <div className="row">
        <button className="secondary" onClick={() => { app.loadSeed(); }}>샘플 데이터 불러오기</button>
        <button className="secondary" onClick={() => { if (window.confirm("모든 데이터를 지울까요?")) { app.reset(); router.push("/onboarding"); } }}>데이터 초기화</button>
      </div>
    </main>
  );
}
