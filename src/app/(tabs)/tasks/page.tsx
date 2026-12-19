"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRequireProfile } from "@/components/useRequireProfile";
import RiskBadge from "@/components/RiskBadge";
import ProgressBar from "@/components/ProgressBar";
import { ASSIGNMENT_TYPE_LABEL } from "@/lib/labels";
import { calcProgress } from "@/lib/risk";
import { riskOf } from "@/lib/riskOf";
import { dDay, dDayLabel, fmtTime, getNow } from "@/lib/time";

/** 과제 관리: 진행중 / 완료 목록, 삭제, 추가 */
export default function Tasks() {
  const app = useRequireProfile();
  const { state } = app;
  const [tab, setTab] = useState<"doing" | "done">("doing");
  const now = getNow();

  const rows = useMemo(
    () =>
      state.assignments
        .map((a) => ({ a, risk: riskOf(a, state, getNow()), progress: calcProgress(a, state.slots) }))
        .sort((x, y) => new Date(x.a.dueAt).getTime() - new Date(y.a.dueAt).getTime()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state],
  );

  if (!state.profile) return <main className="app muted">불러오는 중…</main>;

  const doing = rows.filter((r) => r.risk.level !== "done");
  const done = rows.filter((r) => r.risk.level === "done");
  const list = tab === "doing" ? doing : done;

  function remove(id: string, title: string) {
    if (window.confirm(`"${title}" 과제를 삭제할까요?\n배치된 작업도 함께 사라져요.`)) app.deleteAssignment(id);
  }

  return (
    <main className="app">
      <div className="row between">
        <h1 style={{ fontSize: 22 }}>과제 관리</h1>
        <Link className="btn small" href="/tasks/new">
          + 과제 추가
        </Link>
      </div>

      <div className="seg" role="tablist">
        <button role="tab" aria-selected={tab === "doing"} className={tab === "doing" ? "on" : ""} onClick={() => setTab("doing")}>
          진행중 {doing.length}
        </button>
        <button role="tab" aria-selected={tab === "done"} className={tab === "done" ? "on" : ""} onClick={() => setTab("done")}>
          완료 {done.length}
        </button>
      </div>

      {list.length === 0 && (
        <div className="card empty">
          <p className="muted" style={{ margin: 0 }}>
            {tab === "doing" ? "진행 중인 과제가 없어요." : "완료한 과제가 아직 없어요."}
          </p>
          {tab === "doing" && (
            <Link className="btn full" style={{ marginTop: 12 }} href="/tasks/new">
              첫 과제 추가하기
            </Link>
          )}
        </div>
      )}

      {list.map(({ a, risk, progress }) => {
        const n = dDay(a.dueAt, now);
        return (
          <div key={a.id} className="card">
            <Link href={`/tasks/${a.id}`} style={{ textDecoration: "none" }}>
              <div className="row between">
                <div>
                  <b>{a.title}</b>
                  <div className="muted">
                    {ASSIGNMENT_TYPE_LABEL[a.type]} · {fmtTime(a.dueAt)} 마감
                  </div>
                </div>
                <div className="row">
                  <span className={`pill ${n <= 0 && tab === "doing" ? "hot" : ""}`}>{dDayLabel(n)}</span>
                  <RiskBadge level={risk.level} />
                </div>
              </div>
              <div style={{ marginTop: 10 }}>
                <ProgressBar value={progress} />
              </div>
            </Link>
            <div className="row" style={{ justifyContent: "flex-end", marginTop: 8 }}>
              <button className="link-danger" onClick={() => remove(a.id, a.title)}>
                삭제
              </button>
            </div>
          </div>
        );
      })}
    </main>
  );
}
