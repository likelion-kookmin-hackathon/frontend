"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useRequireProfile } from "@/components/useRequireProfile";
import Character from "@/components/Character";
import Icon from "@/components/Icon";
import { PERSONA_INFO } from "@/lib/labels";

type StepState = "wait" | "doing" | "done";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** 서버 재시작·깨어나는 중에 연결이 끊기면(응답 없음) 잠시 뒤 다시 시도. 서버가 돌려준 오류(4xx/5xx)는 바로 실패 */
async function withRetry<T>(fn: () => Promise<T>, waits = [3000, 6000]): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await fn();
    } catch (e) {
      const network = e instanceof Error && !("status" in e);
      if (!network || i >= waits.length) throw e;
      await sleep(waits[i]);
    }
  }
}

/**
 * 온보딩 마지막: 일정 준비 중 (피그마 '다시 짜기 로딩').
 * 실제로 계획을 만든다 (서버 모드: POST /plan). 단계 표시는 그 진행에 맞춰 체크한다.
 */
export default function Preparing() {
  const app = useRequireProfile();
  const router = useRouter();
  const p = app.state.profile;
  const [states, setStates] = useState<StepState[]>(["doing", "wait", "wait", "wait"]);
  const [error, setError] = useState("");
  const started = useRef(false);

  const classCount = app.state.unavailable.filter((u) => u.kind === "class").length;
  const labels = [
    `${p ? PERSONA_INFO[p.primaryType].name : "내 유형"} 방식 적용하기`,
    classCount > 0 ? `수업 ${classCount}개 불러오기` : "내 시간표 확인하기",
    "바쁜 시간 피해서 배치하기",
    "첫 일정 준비하기",
  ];

  async function run() {
    setError("");
    const set = (i: number, st: StepState) => setStates((xs) => xs.map((x, j) => (j === i ? st : x)));
    try {
      await sleep(700);
      set(0, "done");
      set(1, "doing");
      await sleep(700);
      set(1, "done");
      set(2, "doing");
      await Promise.all([withRetry(() => app.reschedule()), sleep(900)]);
      set(2, "done");
      set(3, "doing");
      await sleep(600);
      set(3, "done");
      await sleep(400);
      router.replace("/onboarding/ready");
    } catch (e) {
      setError(e instanceof Error ? e.message : "일정을 만들지 못했어요.");
    }
  }

  useEffect(() => {
    if (!app.ready || !p || started.current) return;
    started.current = true;
    void run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [app.ready, p]);

  if (!p) return <main className="app onb muted">불러오는 중…</main>;

  return (
    <main className="app onb prep">
      <div className="prep-char">
        <Character gender={p.gender} size={140} />
      </div>
      <h1 className="onb-title center">{p.nickname}님에게 꼭 맞는<br />과제 일정을 만들고 있어요</h1>
      <p className="onb-sub center">잠시만 기다려 주세요</p>

      <ul className="prep-steps">
        {labels.map((l, i) => (
          <li key={l} className={states[i]}>
            <span className="dot">{states[i] === "done" ? <Icon name="check" /> : null}</span>
            <span className="t">{l}</span>
            <span className="s">{states[i] === "done" ? "완료" : states[i] === "doing" ? "진행 중" : ""}</span>
          </li>
        ))}
      </ul>

      {error && (
        <div className="onb-bottom">
          <p className="error">{error}</p>
          <button className="onb-cta" onClick={() => { setStates(["doing", "wait", "wait", "wait"]); void run(); }}>다시 시도</button>
        </div>
      )}
    </main>
  );
}
