"use client";
import { useRouter } from "next/navigation";
import { useApp } from "@/lib/store";
import { makeSeed } from "@/lib/mock/seed";
import { getNow } from "@/lib/time";

/** 로그인 화면. 구글 로그인만 지원 (서버에 로그인 기능이 없어 지금은 화면만 있고, 버튼은 다음 단계로 이동) */
export default function Login() {
  const router = useRouter();
  const app = useApp();

  // 로그인 없이 샘플 데이터로 앱을 둘러보기 (시연용)
  function preview() {
    const seed = makeSeed(getNow());
    if (app.serverMode) {
      if (seed.profile) app.setProfile(seed.profile);
      app.refresh().catch(() => undefined);
    } else {
      app.loadSeed();
    }
    router.push("/home");
  }

  return (
    <main className="app onb">
      <div className="logo-word" aria-label="Re:mind">Re:mind</div>
      <h1 className="onb-title">다시 만나서 반가워요</h1>
      <p className="onb-sub">로그인하면 과제 계획과 집중 기록을<br />그대로 이어서 볼 수 있어요.</p>

      <button className="google-btn" onClick={() => router.push("/onboarding/profile")}>
        <span className="g">G</span> Google 계정으로 로그인
      </button>

      <div className="preview-box">
        <p className="muted">로그인 없이 먼저 써 보고 싶다면</p>
        <button className="preview-btn" onClick={preview}>데모 미리보기</button>
        <small>샘플 과제와 일정이 들어 있는 화면을 둘러볼 수 있어요.</small>
      </div>

      <p className="terms">로그인하면 Re:mind의 <b>이용약관</b>과 <b>개인정보 처리방침</b>에<br />동의하는 것으로 봐요.</p>
    </main>
  );
}
