"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Icon from "@/components/Icon";
import { useApp } from "@/lib/store";
import { type FocusSettings, fmtDuration, focusedSec, loadFocus, mmss, phaseAt } from "@/lib/focus";

const INTRO_FALLBACK_MS = 15000; // 도입 영상(약 13초)이 끝났다는 신호를 못 받아도 넘어가는 시간
const FRIENDS = ["나", "지", "민", "예"];

/**
 * 집중 화면.
 * 1) 도입 영상(intro.mp4, 약 13초) → 2) 캠프파이어 영상(campfire.mp4, 반복) + 상단 큰 타이머
 * 3) 지금 단계 시간의 절반이 남으면 작은 타이머(pill)로 바뀐다
 * 시연용: 주소에 ?speed=60 을 붙이면 1분이 1초로 흐른다
 */
function Focus() {
  const router = useRouter();
  const params = useSearchParams();
  const speed = Math.max(1, Number(params.get("speed")) || 1);
  const { state } = useApp();

  const [settings, setSettings] = useState<FocusSettings | null>(null);
  const [stage, setStage] = useState<"intro" | "run">("intro");
  const [elapsed, setElapsed] = useState(0); // 집중 시작 후 흐른 초 (일시정지 제외, 배속 적용)
  const [paused, setPaused] = useState(false);
  const last = useRef<number | null>(null);

  useEffect(() => {
    const s = loadFocus();
    if (!s) router.replace("/study");
    else setSettings(s);
  }, [router]);

  // 도입 영상이 끝나지 않아도(자동재생 차단 등) 일정 시간 뒤 넘어간다
  useEffect(() => {
    if (stage !== "intro" || !settings) return;
    const t = window.setTimeout(() => setStage("run"), INTRO_FALLBACK_MS);
    return () => window.clearTimeout(t);
  }, [stage, settings]);

  // 타이머: 실제 흐른 시간을 더한다 (탭이 잠깐 멈춰도 어긋나지 않게)
  useEffect(() => {
    if (stage !== "run" || paused) {
      last.current = null;
      return;
    }
    const id = window.setInterval(() => {
      const now = performance.now();
      if (last.current !== null) {
        const d = ((now - last.current) / 1000) * speed;
        setElapsed((e) => e + d);
      }
      last.current = now;
    }, 250);
    return () => window.clearInterval(id);
  }, [stage, paused, speed]);

  if (!settings) return <main className="focus-screen" />;

  const phase = phaseAt(settings, elapsed);
  const done = phase.kind === "done";
  const mini = !done && phase.remainSec <= phase.lengthSec / 2; // 절반 남으면 작은 타이머
  const progress = phase.lengthSec ? 1 - phase.remainSec / phase.lengthSec : 1;
  const todayMin = (state.serverHome?.today.done_minutes ?? 0) + Math.floor(focusedSec(settings, elapsed) / 60);
  const label = phase.kind === "break" ? "쉬는 중" : "집중 중";
  const roundText = settings.rounds > 1 ? ` · ${phase.round}/${settings.rounds}회` : "";

  return (
    <main className="focus-screen">
      {stage === "intro" ? (
        <>
          <video key="intro" className="focus-video" src="/focus/intro.mp4" autoPlay muted playsInline onEnded={() => setStage("run")} />
          <button className="focus-skip" onClick={() => setStage("run")}>건너뛰기</button>
        </>
      ) : (
        <>
          <video key="loop" className="focus-video" src="/focus/campfire.mp4" autoPlay muted loop playsInline />

          {done ? (
            <section className="focus-card done" aria-live="polite">
              <b className="fc-title">집중 완료!</b>
              <p className="muted">{settings.taskTitle} · {fmtDuration(settings.focusMin * settings.rounds)} 집중했어요</p>
              <button className="onb-cta" onClick={() => router.push("/study")}>스터디룸으로</button>
            </section>
          ) : mini ? (
            <button className={`focus-pill ${phase.kind}`} onClick={() => setPaused(!paused)} aria-label={paused ? "다시 시작" : "일시정지"}>
              <span className="live" />
              <b>{mmss(phase.remainSec)}</b>
              <small>{paused ? "멈춤" : label}</small>
              <span className="pp"><Icon name={paused ? "play" : "pause"} /></span>
            </button>
          ) : (
            <section className={`focus-card ${phase.kind}`} aria-label="집중 타이머">
              <div className="fc-top">
                <span className="fc-badge"><span className="live" />{paused ? "멈춤" : label}</span>
                <span className="fc-task">{settings.assignmentTitle} · {settings.taskTitle}{roundText}</span>
                <button className="fc-exit" onClick={() => router.push("/study")}><Icon name="exit" /> 나가기</button>
              </div>
              <small className="muted">{phase.kind === "break" ? "쉬는 시간" : "집중 시간"}</small>
              <div className="fc-main">
                <span className="fc-time">{mmss(phase.remainSec)}</span>
                <span className="muted">/ {mmss(phase.lengthSec)}</span>
                <button className="fc-pp" onClick={() => setPaused(!paused)} aria-label={paused ? "다시 시작" : "일시정지"}>
                  <Icon name={paused ? "play" : "pause"} />
                </button>
              </div>
              <div className="fc-bar"><div style={{ width: `${Math.round(progress * 100)}%` }} /></div>
              <div className="fc-foot">
                <span className="avatars">{FRIENDS.map((f) => <i key={f}>{f}</i>)}</span>
                <small className="muted">{FRIENDS.length}명이 함께 집중 중</small>
                <small className="fc-today">오늘 누적 <b>{fmtDuration(todayMin)}</b></small>
              </div>
              <div className="fc-handle" />
            </section>
          )}
        </>
      )}
    </main>
  );
}

export default function FocusPage() {
  return (
    <Suspense fallback={<main className="focus-screen" />}>
      <Focus />
    </Suspense>
  );
}
