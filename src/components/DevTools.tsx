"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/lib/store";
import { ENV_SERVER, USE_MOCK, isForceMock, setForceMock } from "@/lib/api";
import { BASE, call } from "@/lib/backend";
import { getDemoNow, setDemoNow, toLocalInput, getNow } from "@/lib/time";

/** 개발자 도구 (시연 준비용). 마이페이지 설정 아이콘을 누르면 보인다 */
export default function DevTools() {
  const app = useApp();
  const router = useRouter();
  const [health, setHealth] = useState("");
  const [demo, setDemo] = useState(() => (getDemoNow() ? toLocalInput(new Date(getDemoNow()!)) : ""));
  return (
    <section className="devtools">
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
    </section>
  );
}
