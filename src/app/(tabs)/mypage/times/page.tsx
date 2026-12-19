"use client";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useRequireProfile } from "@/components/useRequireProfile";
import Icon from "@/components/Icon";
import { DAY_LABELS, DAY_ORDER, daysLabel } from "@/lib/recurring";
import type { FixedEventKind } from "@/types";

/** 마이페이지 > 수업 관리(kind=class) / 공부할 수 없는 시간(kind=busy). 매주 반복 일정 = 서버 fixed-events */
function Times() {
  const params = useSearchParams();
  const isClass = params.get("kind") !== "busy";
  const app = useRequireProfile();
  const router = useRouter();
  const { state } = app;
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [f, setF] = useState({ label: "", kind: (isClass ? "class" : "work") as FixedEventKind, days: [] as number[], start: isClass ? "10:30" : "18:00", end: isClass ? "12:00" : "22:00" });

  const items = state.unavailable.filter((u) => (isClass ? u.kind === "class" : u.kind !== "class"));
  const title = isClass ? "수업 관리" : "공부할 수 없는 시간";
  const valid = f.label.trim() && f.days.length > 0 && f.start !== f.end;

  async function add() {
    if (!valid) return;
    setSaving(true);
    setError("");
    try {
      await app.addUnavailable({ label: f.label.trim(), kind: isClass ? "class" : f.kind, days: f.days, start: f.start, end: f.end });
      setF({ ...f, label: "", days: [] });
      setAdding(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "추가하지 못했어요.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="app">
      <header className="detail-top">
        <button className="icon-btn" aria-label="뒤로" onClick={() => router.push("/mypage")}><Icon name="back" /></button>
        <b>{title}</b>
        <span style={{ width: 40 }} />
      </header>
      <p className="muted" style={{ marginTop: 4 }}>
        {isClass ? "수업 시간은 피해서 과제 일정을 짜요." : "알바·수면처럼 매주 반복되는 시간은 피해서 일정을 짜요."}
      </p>

      {items.length === 0 && !adding && <p className="muted">{isClass ? "등록한 수업이 없어요." : "등록한 시간이 없어요."}</p>}
      {items.map((u) => (
        <div key={u.id} className="card time-item">
          <span className="ti"><Icon name={isClass ? "doc" : "clock"} /></span>
          <span className="tt">
            <b>{u.label}</b>
            <small className="muted">{daysLabel(u.days)} {u.start}–{u.end}{!isClass ? ` · ${u.kind === "work" ? "알바" : "기타"}` : ""}</small>
          </span>
          <button className="link-btn" style={{ color: "#e0433a" }} onClick={() => app.removeUnavailable(u.id)}>삭제</button>
        </div>
      ))}

      {adding ? (
        <section className="card">
          <div className="field">
            <label htmlFor="tl">{isClass ? "수업 이름" : "이름"}</label>
            <input id="tl" className="soft" value={f.label} placeholder={isClass ? "예) 운영체제" : "예) 카페 알바"} onChange={(e) => setF({ ...f, label: e.target.value })} />
          </div>
          {!isClass && (
            <div className="row" style={{ gap: 6, marginBottom: 10 }}>
              {([["work", "알바"], ["etc", "기타"]] as [FixedEventKind, string][]).map(([v, l]) => (
                <button key={v} className={`chip${f.kind === v ? " on" : ""}`} onClick={() => setF({ ...f, kind: v })}>{l}</button>
              ))}
            </div>
          )}
          <div className="row" style={{ flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
            {DAY_ORDER.map((d) => (
              <button key={d} className={`day-chip${f.days.includes(d) ? " on" : ""}`} aria-pressed={f.days.includes(d)}
                onClick={() => setF({ ...f, days: f.days.includes(d) ? f.days.filter((x) => x !== d) : [...f.days, d] })}>{DAY_LABELS[d]}</button>
            ))}
          </div>
          <div className="row" style={{ gap: 8 }}>
            <input type="time" value={f.start} aria-label="시작 시간" onChange={(e) => setF({ ...f, start: e.target.value })} />
            <span className="muted">~</span>
            <input type="time" value={f.end} aria-label="끝 시간" onChange={(e) => setF({ ...f, end: e.target.value })} />
          </div>
          {f.end < f.start && <p className="muted" style={{ margin: "6px 0 0", fontSize: 12 }}>끝나는 시간이 더 이르면 자정을 넘기는 일정으로 저장해요.</p>}
          {error && <p className="error">{error}</p>}
          <div className="row" style={{ marginTop: 12 }}>
            <button className="secondary" onClick={() => setAdding(false)}>취소</button>
            <button disabled={!valid || saving} onClick={add}>{saving ? "추가하는 중…" : "추가하기"}</button>
          </div>
        </section>
      ) : (
        <button className="secondary" style={{ width: "100%", marginTop: 8 }} onClick={() => setAdding(true)}>+ {isClass ? "수업 추가" : "시간 추가"}</button>
      )}
    </main>
  );
}

export default function TimesPage() {
  return (
    <Suspense fallback={<main className="app muted">불러오는 중…</main>}>
      <Times />
    </Suspense>
  );
}
