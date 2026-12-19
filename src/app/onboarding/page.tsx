"use client";
import { useEffect, useState } from "react";
import Icon from "@/components/Icon";
import { setForceMock } from "@/lib/api";
import { AUTH_ENABLED, hasSession, signInWithEmail, signInWithGoogle } from "@/lib/auth";
import { goAfterLogin } from "@/lib/afterLogin";

/**
 * 로그인 화면 (Supabase Auth).
 * - 이메일 로그인: 시연은 테스트 계정으로. 백엔드가 이 계정을 데모 사용자(시드 데이터)와 연결한다
 * - Google 로그인: 새 사용자는 온보딩부터
 * Supabase 환경변수가 없으면 로그인 없이 데모 사용자로 둘러볼 수 있게 한다 (토큰 없는 요청 = 데모 사용자)
 */
export default function Login() {
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  // 이미 로그인돼 있으면 바로 다음 화면으로
  useEffect(() => {
    hasSession().then((ok) => {
      if (ok) void goAfterLogin();
    });
  }, []);

  async function google() {
    if (!AUTH_ENABLED) {
      setForceMock(false);
      window.location.href = "/onboarding/profile";
      return;
    }
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch (e) {
      setMsg((e as Error).message);
      setBusy(false);
    }
  }

  async function emailLogin() {
    if (!email.trim() || !pw) {
      setMsg("이메일과 비밀번호를 입력해 주세요.");
      return;
    }
    setBusy(true);
    try {
      await signInWithEmail(email, pw);
      await goAfterLogin();
    } catch (e) {
      setMsg((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <main className="app onb">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/logo.png" alt="Re:mind" width={123} height={41} className="logo-img" />
      <h1 className="onb-title">다시 만나서 반가워요</h1>
      <p className="onb-sub">로그인하면 과제 계획과 집중 기록을<br />그대로 이어서 볼 수 있어요.</p>

      <button className="google-btn" onClick={google} disabled={busy}>
        <span className="g">G</span> Google 계정으로 로그인
      </button>
      <p className="or">또는 이메일로 로그인</p>

      <div className="field">
        <label htmlFor="em">이메일</label>
        <input id="em" type="email" className="soft" value={email} onChange={(e) => { setEmail(e.target.value); setMsg(""); }} placeholder="example@email.com" autoComplete="off" />
      </div>
      <div className="field">
        <label htmlFor="pw">비밀번호</label>
        <div className="pw-wrap">
          <input
            id="pw"
            type={show ? "text" : "password"}
            className="soft"
            value={pw}
            onChange={(e) => { setPw(e.target.value); setMsg(""); }}
            onKeyDown={(e) => e.key === "Enter" && emailLogin()}
            placeholder="비밀번호 입력"
            autoComplete="off"
          />
          <button type="button" className="eye" aria-label="비밀번호 보기" onClick={() => setShow(!show)}>
            <Icon name="eye" />
          </button>
        </div>
      </div>
      {msg && <p className="error" style={{ margin: "0 0 10px" }}>{msg}</p>}
      <button className="onb-cta" onClick={emailLogin} disabled={busy}>{busy ? "로그인하는 중…" : "로그인"}</button>

      <div className="login-links">
        <button className="plain" onClick={() => setMsg("시연 버전에서는 지원하지 않아요.")}>비밀번호 찾기</button>
        <button className="plain accent" onClick={() => setMsg("시연 버전에서는 Google 계정으로 시작해 주세요.")}>회원가입</button>
      </div>
      <p className="terms">로그인하면 Re:mind의 <b>이용약관</b>과 <b>개인정보 처리방침</b>에<br />동의하는 것으로 봐요.</p>
    </main>
  );
}
