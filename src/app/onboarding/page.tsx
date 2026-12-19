"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/components/Icon";

/** 로그인 화면. 서버에 로그인 기능이 없어서 지금은 화면만 있고, 어떤 버튼이든 다음 단계(프로필 입력)로 이동 */
export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const go = () => router.push("/onboarding/profile");

  return (
    <main className="app onb">
      <div className="logo-word" aria-label="Re:mind">Re:mind</div>
      <h1 className="onb-title">다시 만나서 반가워요</h1>
      <p className="onb-sub">로그인하면 과제 계획과 집중 기록을<br />그대로 이어서 볼 수 있어요.</p>

      <button className="google-btn" onClick={go}>
        <span className="g">G</span> Google 계정으로 로그인
      </button>
      <p className="or">또는 이메일로 로그인</p>

      <div className="field">
        <label htmlFor="em">이메일</label>
        <input id="em" type="email" className="soft" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="example@email.com" />
      </div>
      <div className="field">
        <label htmlFor="pw">비밀번호</label>
        <div className="pw-wrap">
          <input id="pw" type={show ? "text" : "password"} className="soft" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="비밀번호 입력" />
          <button type="button" className="eye" aria-label="비밀번호 보기" onClick={() => setShow(!show)}>
            <Icon name="eye" />
          </button>
        </div>
      </div>
      <button className="onb-cta" onClick={go}>로그인</button>

      <div className="login-links">
        <button className="plain" onClick={() => undefined}>비밀번호 찾기</button>
        <button className="plain accent" onClick={go}>회원가입</button>
      </div>
      <p className="terms">로그인하면 Re:mind의 <b>이용약관</b>과 <b>개인정보 처리방침</b>에<br />동의하는 것으로 봐요.</p>
    </main>
  );
}
