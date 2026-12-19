"use client";
import { setForceMock } from "@/lib/api";
import { makeSeed } from "@/lib/mock/seed";
import { getNow } from "@/lib/time";

const MOCK_STATE_KEY = "deadline-nav:state:v1";

/**
 * 로그인 화면.
 * - Google 로그인: 실제 서버(API)와 연결된 흐름으로 시작 (서버에 로그인 기능이 없어 지금은 프로필 입력으로 이동)
 * - 데모 미리보기: API 연결 없이, 샘플 데이터(목 모드)로 앱을 둘러봄 (시연용)
 * 두 모드는 저장 공간이 따로라서 서로 데이터가 섞이지 않아요. 모드는 페이지를 새로 불러와서 바꿔요.
 */
export default function Login() {
  function google() {
    setForceMock(false);
    window.location.href = "/onboarding/profile";
  }

  function preview() {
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

      <div className="preview-box">
        <p className="muted">로그인 없이 먼저 써 보고 싶다면</p>
        <button className="preview-btn" onClick={preview}>데모 미리보기</button>
        <small>서버 연결 없이, 샘플 과제와 일정으로 둘러볼 수 있어요.</small>
      </div>

      <p className="terms">로그인하면 Re:mind의 <b>이용약관</b>과 <b>개인정보 처리방침</b>에<br />동의하는 것으로 봐요.</p>
    </main>
  );
}
