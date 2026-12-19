"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import OnbHeader from "@/components/OnbHeader";
import Character from "@/components/Character";
import Icon from "@/components/Icon";
import { ONB_KEY } from "@/lib/labels";

const SCHOOLS = ["국민대학교", "서울대학교", "연세대학교", "고려대학교", "성균관대학교", "한양대학교", "이화여자대학교", "서강대학교"];
/** 온보딩 프로필 3단계: 성별(캐릭터) → 닉네임 → 학교·학과·학년. 수업은 마이페이지 '수업 관리'에서 추가 */
export default function OnbProfile() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [gender, setGender] = useState<"female" | "male" | null>("female");
  const [nickname, setNickname] = useState("");
  const [school, setSchool] = useState("");
  const [schoolQ, setSchoolQ] = useState("");
  const [major, setMajor] = useState("");
  const [grade, setGrade] = useState(3);

  // 새로고침해도 입력이 남도록 세션에 임시 저장
  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(ONB_KEY);
      if (raw) {
        const d = JSON.parse(raw);
        if (d.gender !== undefined) setGender(d.gender);
        if (d.nickname) setNickname(d.nickname);
        if (d.school) setSchool(d.school);
        if (d.major) setMajor(d.major);
        if (d.grade) setGrade(d.grade);
      }
    } catch {
      /* 무시 */
    }
  }, []);

  const nickOk = nickname.trim().length >= 2 && nickname.trim().length <= 10;
  const matches = schoolQ.trim() ? SCHOOLS.filter((s) => s.includes(schoolQ.trim())) : [];
  const canNext = step === 1 ? true : step === 2 ? nickOk : step === 3 ? !!school && !!major.trim() : true;

  function back() {
    if (step === 1) router.push("/onboarding");
    else setStep(step - 1);
  }
  function finish() {
    try {
      window.sessionStorage.setItem(
        ONB_KEY,
        JSON.stringify({ gender, nickname: nickname.trim(), school, major: major.trim(), grade, courses: [] }),
      );
    } catch {
      /* 무시 */
    }
    router.push("/onboarding/survey");
  }
  function next() {
    if (step < 3) setStep(step + 1);
    else finish();
  }

  return (
    <main className="app onb">
      <OnbHeader step={step} total={3} onBack={back} />

      {step === 1 && (
        <>
          <h1 className="onb-title">성별을 알려 주세요</h1>
          <p className="onb-sub">캐릭터 모습을 정할 때 써요.<br />나중에 마이에서 바꿀 수 있어요.</p>
          <div className="gender-grid">
            {(["female", "male"] as const).map((g) => (
              <button key={g} className={`gender-card${gender === g ? " on" : ""}`} onClick={() => setGender(g)} aria-pressed={gender === g}>
                <span className="tick">{gender === g && <Icon name="check" />}</span>
                <Character gender={g} size={128} />
                <b>{g === "female" ? "여자" : "남자"}</b>
              </button>
            ))}
          </div>
        </>
      )}

      {step === 2 && (
        <>
          <h1 className="onb-title">반가워요!<br />어떻게 불러드릴까요?</h1>
          <p className="onb-sub">친구들에게도 이 이름으로 보여요.</p>
          <div className="field">
            <label htmlFor="nk">이름 또는 닉네임</label>
            <input id="nk" className="soft" value={nickname} maxLength={10} onChange={(e) => setNickname(e.target.value)} placeholder="예) 민지" />
          </div>
          <p className="hint">2–10자, 나중에 마이에서 바꿀 수 있어요.</p>
        </>
      )}

      {step === 3 && (
        <>
          <h1 className="onb-title">어느 학교, 어떤 학과에<br />다니고 있나요?</h1>
          <p className="onb-sub">같은 수업을 듣는 친구와 랭킹을 찾을 때 써요.</p>
          <div className="field">
            <label>학교</label>
            <div className="search-in">
              <Icon name="search" />
              <input className="soft" value={schoolQ} onChange={(e) => setSchoolQ(e.target.value)} placeholder="학교 이름 검색" aria-label="학교 이름 검색" />
            </div>
            {(matches.length > 0 || (schoolQ.trim() && !SCHOOLS.includes(schoolQ.trim()))) && (
              <div className="school-list">
                {matches.map((s) => (
                  <button key={s} onClick={() => { setSchool(s); setSchoolQ(""); }}>{s}</button>
                ))}
                {schoolQ.trim() && !SCHOOLS.includes(schoolQ.trim()) && (
                  <button onClick={() => { setSchool(schoolQ.trim()); setSchoolQ(""); }}>“{schoolQ.trim()}” 직접 입력</button>
                )}
              </div>
            )}
            {school && (
              <div className="school-pick">
                <span className="si"><Icon name="school" /></span>
                <b>{school}</b>
                <span className="ck"><Icon name="check" /></span>
              </div>
            )}
          </div>
          <div className="field">
            <label htmlFor="mj">학과</label>
            <input id="mj" className="soft" value={major} onChange={(e) => setMajor(e.target.value)} placeholder="예) 소프트웨어학부" />
          </div>
          <div className="field">
            <label>학년</label>
            <div className="grade-row">
              {[1, 2, 3, 4].map((g) => (
                <button key={g} className={`grade${grade === g ? " on" : ""}`} onClick={() => setGrade(g)} aria-pressed={grade === g}>{g}학년</button>
              ))}
            </div>
          </div>
        </>
      )}

      <div className="onb-bottom">
        <button className="onb-cta" disabled={!canNext} onClick={next}>
          다음
        </button>
        {step === 1 && <button className="plain" onClick={() => { setGender(null); setStep(2); }}>선택하지 않을래요</button>}
      </div>
    </main>
  );
}
