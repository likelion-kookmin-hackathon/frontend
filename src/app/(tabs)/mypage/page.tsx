"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRequireProfile } from "@/components/useRequireProfile";
import Character from "@/components/Character";
import Icon from "@/components/Icon";
import Toggle from "@/components/Toggle";
import DevTools from "@/components/DevTools";
import { ASSIGNMENT_TYPE_LABEL, PERSONA_INFO, PERSONA_TAGLINE } from "@/lib/labels";
import { AUTH_ENABLED, getAccount, signOut } from "@/lib/auth";
import { loadPrefs, savePrefs, type Prefs } from "@/lib/prefs";
import { slotMinutes } from "@/lib/time";
import type { AssignmentType } from "@/types";

const SCHOOLS = ["국민대학교", "서울대학교", "연세대학교", "고려대학교", "성균관대학교", "한양대학교", "이화여자대학교", "서강대학교"];
const BADGES = 7; // 뱃지 기능 전까지 시연용 고정값

/** 마이페이지 (피그마 '마이페이지'): 프로필, 내 작업 유형, 이번 학기 기록, 공부 설정, 앱 설정 */
export default function MyPage() {
  const app = useRequireProfile();
  const router = useRouter();
  const { state } = app;
  const [editing, setEditing] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [dev, setDev] = useState(false);
  const [toast, setToast] = useState("");
  const [prefs, setPrefs] = useState<Prefs>({ deadlineAlert: true, darkMode: false });
  const [account, setAccount] = useState<{ email: string | null; provider: string } | null>(null);
  const [form, setForm] = useState({ nickname: "", school: "", major: "", grade: 3 });

  useEffect(() => {
    setPrefs(loadPrefs());
    getAccount().then(setAccount);
  }, []);

  if (!state.profile) return <main className="app muted">불러오는 중…</main>;
  const p = state.profile;
  const info = PERSONA_INFO[p.primaryType];

  // 이번 학기 기록: 완료한 작업 시간, 끝낸 과제 수
  const focusMin = state.slots.filter((s) => s.done && !s.replanned).reduce((n, s) => n + slotMinutes(s), 0);
  const doneCount = state.assignments.filter((a) => a.status === "done" || (a.subtasks.length > 0 && state.slots.filter((s) => s.assignmentId === a.id).every((s) => s.done) && state.slots.some((s) => s.assignmentId === a.id))).length;
  const classCount = state.unavailable.filter((u) => u.kind === "class").length;
  const busyCount = state.unavailable.filter((u) => u.kind !== "class").length;

  function say(m: string) {
    setToast(m);
    window.setTimeout(() => setToast(""), 1800);
  }
  function openEdit() {
    setForm({ nickname: p.nickname, school: p.school ?? "", major: p.major ?? "", grade: p.grade ?? 3 });
    setEditing(true);
  }
  function saveEdit() {
    const nick = form.nickname.trim();
    if (nick.length < 2 || nick.length > 10) return say("닉네임은 2~10자로 입력해 주세요");
    app.updateProfile({ nickname: nick, school: form.school.trim(), major: form.major.trim(), grade: form.grade });
    setEditing(false);
    say("프로필을 저장했어요");
  }
  function setPref(patch: Partial<Prefs>) {
    setPrefs(savePrefs(patch));
  }

  const accountLabel = !AUTH_ENABLED ? "시연 모드" : account ? (account.provider === "google" ? "Google 연결됨" : account.email ?? "이메일 계정") : "로그인 안 됨";

  return (
    <main className="app my">
      <header className="row between">
        <h1 style={{ fontSize: 22, margin: 0 }}>마이페이지</h1>
        <button className="icon-btn" aria-label="개발자 도구" aria-pressed={dev} onClick={() => setDev(!dev)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
          </svg>
        </button>
      </header>

      {/* 프로필 */}
      <section className="card my-profile">
        <div className="avatar"><Character gender={p.gender} size={56} /></div>
        <div className="who">
          <b>{p.nickname}</b>
          <small className="muted">{[p.school, p.major].filter(Boolean).join(" · ") || "학교 정보 없음"}</small>
          {p.grade ? <small className="muted">{p.grade}학년</small> : null}
        </div>
        <button className="chip-btn" onClick={() => (editing ? setEditing(false) : openEdit())}>{editing ? "닫기" : "프로필 수정"}</button>
      </section>
      {editing && (
        <section className="card my-edit">
          <div className="field">
            <label htmlFor="nick">닉네임</label>
            <input id="nick" className="soft" value={form.nickname} maxLength={10} onChange={(e) => setForm({ ...form, nickname: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="school">학교</label>
            <input id="school" className="soft" list="school-list" value={form.school} onChange={(e) => setForm({ ...form, school: e.target.value })} />
            <datalist id="school-list">{SCHOOLS.map((s) => <option key={s} value={s} />)}</datalist>
          </div>
          <div className="field">
            <label htmlFor="major">학과</label>
            <input id="major" className="soft" value={form.major} onChange={(e) => setForm({ ...form, major: e.target.value })} />
          </div>
          <div className="field">
            <label>학년</label>
            <div className="row" style={{ gap: 6 }}>
              {[1, 2, 3, 4].map((g) => (
                <button key={g} className={`grade${form.grade === g ? " on" : ""}`} aria-pressed={form.grade === g} onClick={() => setForm({ ...form, grade: g })}>{g}학년</button>
              ))}
            </div>
          </div>
          <button className="onb-cta" onClick={saveEdit}>저장</button>
        </section>
      )}

      {/* 내 작업 유형 */}
      <section className="card">
        <div className="row between">
          <b>내 작업 유형</b>
          <button className="link-gray" onClick={() => router.push("/onboarding/survey")}>다시 검사하기 ›</button>
        </div>
        <div className="my-type">
          <span className="ti"><Icon name="clock" /></span>
          <span>
            <b className="accent">{info.name}</b>
            <small>{PERSONA_TAGLINE[p.primaryType]}</small>
          </span>
        </div>
        <p className="muted" style={{ margin: "8px 0 0", fontSize: 12 }}>실제 작업 기록이 쌓이면 유형이 더 정확해져요.</p>
      </section>

      {/* 이번 학기 기록 */}
      <section className="card">
        <button className="row between plain-row" onClick={() => setShowReport(!showReport)} aria-expanded={showReport}>
          <b>이번 학기 기록</b>
          <span className="muted">{showReport ? "접기" : "›"}</span>
        </button>
        <div className="my-stats">
          <div><small className="muted">집중 시간</small><b className="accent">{Math.floor(focusMin / 60)}<small>시간</small></b></div>
          <div><small className="muted">완료 과제</small><b>{doneCount}<small>개</small></b></div>
          <div><small className="muted">받은 뱃지</small><b>{BADGES}<small>개</small></b></div>
        </div>
        {showReport && (
          <div className="my-report">
            <b style={{ fontSize: 14 }}>나의 시간 보정 리포트</b>
            {Object.keys(state.corrections).length === 0 ? (
              <p className="muted" style={{ margin: "4px 0 0" }}>과제를 끝내고 피드백을 남기면 유형별로 얼마나 더 걸리는지 알려 드려요.</p>
            ) : (
              (Object.entries(state.corrections) as [AssignmentType, number][]).map(([t, k]) => (
                <p key={t} style={{ margin: "4px 0 0" }}>
                  <b>{ASSIGNMENT_TYPE_LABEL[t]}</b> 과제는{" "}
                  {k > 1.05 ? `예상보다 ${k.toFixed(1)}배 걸려요` : k < 0.95 ? `예상보다 ${(1 / k).toFixed(1)}배 빨리 끝나요` : "예상과 비슷하게 끝나요"}
                </p>
              ))
            )}
          </div>
        )}
      </section>

      {/* 공부 설정 */}
      <section className="card my-list">
        <b>공부 설정</b>
        <Link href="/mypage/times?kind=class" className="my-row"><Icon name="doc" /><span>수업 관리</span><small>{classCount}개 ›</small></Link>
        <Link href="/mypage/times?kind=busy" className="my-row"><Icon name="clock" /><span>공부할 수 없는 시간</span><small>{busyCount}개 ›</small></Link>
        <button className="my-row" onClick={() => say("뱃지 모아보기는 준비 중이에요")}><Icon name="flag" /><span>뱃지 모아보기</span><small>›</small></button>
      </section>

      {/* 앱 설정 */}
      <section className="card my-list">
        <b>앱 설정</b>
        <div className="my-row"><Icon name="bell" /><span>마감 알림</span><Toggle on={prefs.deadlineAlert} label="마감 알림" onChange={(v) => setPref({ deadlineAlert: v })} /></div>
        <div className="my-row"><Icon name="moon" /><span>다크 모드</span><Toggle on={prefs.darkMode} label="다크 모드" onChange={(v) => { setPref({ darkMode: v }); if (v) say("다크 모드는 준비 중이에요"); }} /></div>
        <button
          className="my-row"
          onClick={async () => {
            if (!AUTH_ENABLED || !account) return;
            if (window.confirm("로그아웃할까요?")) {
              await signOut();
              window.location.href = "/onboarding";
            }
          }}
        >
          <Icon name="user" /><span>계정</span><small>{accountLabel}{AUTH_ENABLED && account ? " · 로그아웃 ›" : ""}</small>
        </button>
        <button className="my-row" onClick={() => say("고객센터는 준비 중이에요")}><Icon name="users" /><span>고객센터</span><small>›</small></button>
      </section>

      {dev && <DevTools />}
      {toast && <div className="toast" role="status">{toast}</div>}
    </main>
  );
}
