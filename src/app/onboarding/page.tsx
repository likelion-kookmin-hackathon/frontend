"use client";
import { useState } from "react";
import Icon from "@/components/Icon";
import { setForceMock } from "@/lib/api";
import { makeSeed } from "@/lib/mock/seed";
import { getNow } from "@/lib/time";

const MOCK_STATE_KEY = "deadline-nav:state:v1";

// 시연용 데모 계정. 이 이메일/비밀번호로 로그인하면 API 없이 샘플 데이터로 들어가요. 바꾸려면 여기만 수정하세요.
const DEMO_EMAIL = "demo@remind.app";
const DEMO_PASSWORD = "remind1234";

/**
 * 로그인 화면.
 * - Google 로그인: 실제 서버(API)와 연결된 흐름으로 시작 (서버에 로그인 기능이 없어 지금은 프로필 입력으로 이동)
 * - 이메일 로그인: API를 부르지 않아요. 위의 데모 계정 값을 입력하면 샘플 데이터(목 모드)로 들어가요. (시연용)
 * 두 모드는 저장 공간이 따로라서 데이터가 섞이지 않아요. 모드는 페이지를 새로 불러와서 바꿔요.
 */
export default function Login() {
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const [msg, setMsg] = useState("");

  function google() {
    setForceMock(false);
    window.location.href = "/onboarding/profile";
  }

  function emailLogin() {
    if (email.trim().toLowerCase() !== DEMO_EMAIL || pw !== DEMO_PASSWORD) {
      setMsg("이메일 또는 비밀번호가 맞지 않아요.");
      return;
    }
    try {
      window.localStorage.setItem(MOCK_STATE_KEY, JSON.stringify(makeSeed(getNow())));
    } catch {
      /* 무시 */
    }
    setForceMock(true);
    window.location.href = "/home";
  }

  return (
    <main className="app onb">
      <div className="logo-word" aria-label="Re:mind">Re:mind</div>
      <h1 className="onb-title">다시 만나서 반가워요</h1>
      <p className="onb-sub">로그인하면 과제 계획과 집중 기록을<br />그대로 이어서 볼 수 있어요.</p>

      <button className="google-btn" onClick={google}>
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
      <button className="onb-cta" onClick={emailLogin}>로그인</button>

      <div className="login-links">
        <button className="plain" onClick={() => setMsg("시연 버전에서는 지원하지 않아요.")}>비밀번호 찾기</button>
        <button className="plain accent" onClick={() => setMsg("시연 버전에서는 Google 로그인을 이용해 주세요.")}>회원가입</button>
      </div>
      <p className="terms">로그인하면 Re:mind의 <b>이용약관</b>과 <b>개인정보 처리방침</b>에<br />동의하는 것으로 봐요.</p>
    </main>
  );
}
