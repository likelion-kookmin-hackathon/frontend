"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRequireProfile } from "@/components/useRequireProfile";
import RiskBadge from "@/components/RiskBadge";
import { fmtMin } from "@/lib/time";

const TITLE = {
  missed: "못 한 작업을 다시 짰어요",
  reschedule: "남은 일정을 다시 짰어요",
  emergency: "긴급 모드 제안이에요",
} as const;
// 위험도 비교의 왼쪽은 '원래 계획'이 아니라 제안을 받지 않았을 때의 상태
const SIDE = {
  missed: ["그대로 두면", "다시 짜면"],
  reschedule: ["지금", "다시 짜면"],
  emergency: ["지금", "긴급 모드"],
} as const;
const PRIORITY = { required: "필수", reducible: "축소", optional: "생략" } as const;

/** 복구 제안: 변경 전/후를 비교하고 수락하거나 취소 (수락 전까지 저장되지 않음) */
export default function Recovery() {
  const app = useRequireProfile();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [more, setMore] = useState(false);
  const [error, setError] = useState("");
  const p = app.state.proposal;

  if (!app.ready) return <main className="app muted">불러오는 중…</main>;
  if (!p) {
    return (
      <main className="app">
        <p>확인할 제안이 없어요.</p>
        <Link href="/home" className="btn">홈으로</Link>
      </main>
    );
  }

  const titleOf = (id: string) => app.state.assignments.find((a) => a.id === id)?.title ?? "";
  const riskIds = Object.keys(p.riskBefore).filter((id) => p.riskBefore[id].level !== "done" || p.riskAfter[id].level !== "done");

  async function accept() {
    setBusy(true);
    setError("");
    try {
      await app.acceptProposal();
      router.push("/home");
    } catch (e) {
      setError(e instanceof Error ? e.message : "수락하지 못했어요.");
    } finally {
      setBusy(false);
    }
  }
  function discard() {
    app.discardProposal();
    router.push("/home");
  }
  async function toEmergency(id: string) {
    setBusy(true);
    try {
      await app.proposeEmergency(id);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="app" style={{ paddingBottom: 110 }}>
      <h1 style={{ fontSize: 22 }}>{TITLE[p.kind]}</h1>
      <p className="muted">마음에 들면 수락해 주세요. 수락하기 전에는 일정이 바뀌지 않아요.</p>
      {p.message && <div className="banner">{p.message}</div>}
      {error && <div className="warn-box">{error}</div>}

      <h2>마감 위험도</h2>
      {riskIds.map((id) => (
        <div key={id} className="card">
          <div className="row between">
            <b>{titleOf(id)}</b>
            <div className="row risk-cmp">
              <span className="side"><RiskBadge level={p.riskBefore[id].level} /><small>{SIDE[p.kind][0]}</small></span>
              <span className="muted">→</span>
              <span className="side"><RiskBadge level={p.riskAfter[id].level} /><small>{SIDE[p.kind][1]}</small></span>
            </div>
          </div>
          <p className="muted" style={{ margin: "8px 0 0" }}>{p.riskAfter[id].reason}</p>
        </div>
      ))}

      {p.unscheduled.length > 0 && (
        <div className="warn-box">
          <b>배치하지 못한 작업이 있어요</b>
          {p.unscheduled.map((u) => (
            <div key={u.assignmentId}>{u.title}: {fmtMin(u.minutes)}</div>
          ))}
          <div className="muted">마감 전에 시간이 부족해요. 긴급 모드로 줄이는 걸 추천해요.</div>
        </div>
      )}

      {p.emergencyItems && (
        <>
          <h2>작업별 분류</h2>
          {p.emergencyItems.map((it, i) => (
            <div key={i} className="card row between">
              <span className={it.afterMin === 0 ? "strike" : ""}>{it.title}</span>
              <span className="row">
                <span className="muted">
                  {it.afterMin === 0 ? fmtMin(it.beforeMin) : it.afterMin !== it.beforeMin ? `${fmtMin(it.beforeMin)} → ${fmtMin(it.afterMin)}` : fmtMin(it.beforeMin)}
                </span>
                <span className={`pri pri-${it.afterMin === 0 ? "optional" : it.afterMin !== it.beforeMin ? "reducible" : "required"}`}>
                  {it.afterMin === 0 ? "생략" : it.afterMin !== it.beforeMin ? "축소" : "필수"}
                </span>
              </span>
            </div>
          ))}
        </>
      )}

      <h2>바뀌는 일정</h2>
      {p.changes.length === 0 && <p className="muted">바뀌는 일정이 없어요.</p>}
      {(more ? p.changes : p.changes.slice(0, 3)).map((c, i) => (
        <div key={i} className="card">
          <b>{c.title}</b>{c.missed && <span className="pri pri-optional" style={{ marginLeft: 6 }}>못 한 작업</span>}
          <div className="muted">{c.assignmentTitle}</div>
          <div className="chg">
            <div>
              <span className="chg-h">변경 전</span>
              {c.before.length ? c.before.map((t) => <div key={t} className="del">{t}</div>) : <div className="muted">-</div>}
            </div>
            <div>
              <span className="chg-h">변경 후</span>
              {c.after.length ? c.after.map((t) => <div key={t} className="add">{t}</div>) : <div className="muted">배치 없음</div>}
            </div>
          </div>
        </div>
      ))}

      {p.changes.length > 3 && (
        <button className="secondary full" onClick={() => setMore(!more)}>
          {more ? "접기" : `나머지 ${p.changes.length - 3}개 작업도 시간이 조금 바뀌어요`}
        </button>
      )}

      {p.kind !== "emergency" &&
        p.suggestEmergency.map((id) => (
          <div key={id} className="warn-box">
            <b>{titleOf(id)}</b>는 다시 짜도 마감이 위험해요.
            <button className="secondary" style={{ marginTop: 8 }} disabled={busy} onClick={() => toEmergency(id)}>
              {busy ? "계산 중…" : "긴급 모드로 보기"}
            </button>
          </div>
        ))}

      <div className="cta-bar">
        <div className="inner">
          <button className="secondary" onClick={discard}>취소</button>
          <button onClick={accept}>수락</button>
        </div>
      </div>
    </main>
  );
}
