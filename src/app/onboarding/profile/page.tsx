"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import OnbHeader from "@/components/OnbHeader";
import Icon from "@/components/Icon";
import { DAY_LABELS, DAY_ORDER, daysLabel } from "@/lib/recurring";
import { ONB_KEY } from "@/lib/labels";
import type { Course } from "@/types";

const SCHOOLS = ["국민대학교", "서울대학교", "연세대학교", "고려대학교", "성균관대학교", "한양대학교", "이화여자대학교", "서강대학교"];
// 학교 시간표 불러오기 (연동 전 예시 수업)
const SAMPLE_COURSES: Course[] = [
  { name: "운영체제", section: "1분반", days: [1, 3], start: "13:00" },
  { name: "데이터 구조", section: "2분반", days: [3, 4], start: "15:00" },
  { name: "미디어디자인", section: "1분반", days: [4], start: "10:00" },
  { name: "언어의 이해", section: "3분반", days: [5], start: "10:00" },
];
const courseLabel = (c: Course) => `${c.section ? c.section + " · " : ""}${daysLabel(c.days)} ${c.start}`;

/** 온보딩 프로필 4단계: 성별(캐릭터) → 닉네임 → 학교·학과·학년 → 이번 학기 수업 */
export default function OnbProfile() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [gender, setGender] = useState<"female" | "male" | null>("female");
  const [nickname, setNickname] = useState("");
  const [school, setSchool] = useState("");
  const [schoolQ, setSchoolQ] = useState("");
  const [major, setMajor] = useState("");
  const [grade, setGrade] = useState(3);
  const [courses, setCourses] = useState<Course[]>([]);
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [loaded, setLoaded] = useState(false);
  const [adding, setAdding] = useState(false);
  const [nc, setNc] = useState({ name: "", days: [] as number[], start: "10:00" });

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
  function loadSample() {
    setCourses(SAMPLE_COURSES);
    setPicked(new Set([0, 1, 2]));
    setLoaded(true);
  }
  function addCourse() {
    if (!nc.name.trim() || nc.days.length === 0) return;
    const c: Course = { name: nc.name.trim(), days: nc.days, start: nc.start };
    const next = [...courses, c];
    setCourses(next);
    setPicked(new Set([...picked, next.length - 1]));
    setNc({ name: "", days: [], start: "10:00" });
    setAdding(false);
    setLoaded(true);
  }
  function finish() {
    const chosen = courses.filter((_, i) => picked.has(i));
    try {
      window.sessionStorage.setItem(
        ONB_KEY,
        JSON.stringify({ gender, nickname: nickname.trim(), school, major: major.trim(), grade, courses: chosen }),
      );
    } catch {
      /* 무시 */
    }
    router.push("/onboarding/survey");
  }
  function next() {
    if (step < 4) setStep(step + 1);
    else finish();
  }

  return (
    <main className="app onb">
      <OnbHeader step={step} total={4} onBack={back} />

      {step === 1 && (
        <>
          <h1 className="onb-title">성별을 알려 주세요</h1>
          <p className="onb-sub">캐릭터 모습을 정할 때 써요.<br />나중에 마이에서 바꿀 수 있어요.</p>
          <div className="gender-grid">
            {(["female", "male"] as const).map((g) => (
              <button key={g} className={`gender-card${gender === g ? " on" : ""}`} onClick={() => setGender(g)} aria-pressed={gender === g}>
                <span className="tick">{gender === g && <Icon name="check" />}</span>
                <span className="char-ph">{g === "female" ? "여자 캐릭터" : "남자 캐릭터"}</span>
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

      {step === 4 && (
        <>
          <h1 className="onb-title">이번 학기 수업을<br />알려 주세요</h1>
          <p className="onb-sub">수업을 추가하면 과제 마감을 함께 챙겨요.</p>
          <button className="load-tt" onClick={loadSample}>
            <Icon name="calendar" /> 학교 시간표 불러오기
          </button>
          <div className="row between" style={{ margin: "22px 0 8px" }}>
            <span className="muted" style={{ fontWeight: 700 }}>{loaded ? `불러온 수업 ${courses.length}개` : "수업 목록"}</span>
            <button className="link-btn" onClick={() => setAdding(!adding)}>+ 직접 추가</button>
          </div>
          {adding && (
            <div className="card">
              <input className="soft" value={nc.name} onChange={(e) => setNc({ ...nc, name: e.target.value })} placeholder="수업 이름" aria-label="수업 이름" style={{ marginBottom: 8 }} />
              <div className="row" style={{ flexWrap: "wrap", marginBottom: 8 }}>
                {DAY_ORDER.slice(0, 5).map((d) => (
                  <button key={d} className={`day-chip${nc.days.includes(d) ? " on" : ""}`} aria-pressed={nc.days.includes(d)}
                    onClick={() => setNc({ ...nc, days: nc.days.includes(d) ? nc.days.filter((x) => x !== d) : [...nc.days, d] })}>{DAY_LABELS[d]}</button>
                ))}
                <input type="time" value={nc.start} onChange={(e) => setNc({ ...nc, start: e.target.value })} aria-label="시작 시간" style={{ width: 120 }} />
              </div>
              <button className="small" disabled={!nc.name.trim() || nc.days.length === 0} onClick={addCourse}>추가하기</button>
            </div>
          )}
          {!loaded && !adding && <p className="muted">시간표를 불러오거나 직접 추가해 주세요. 나중에 캘린더에서도 추가할 수 있어요.</p>}
          {courses.map((c, i) => (
            <button key={c.name + i} className="course" onClick={() => { const n = new Set(picked); if (n.has(i)) n.delete(i); else n.add(i); setPicked(n); }} aria-pressed={picked.has(i)}>
              <span className="ci"><Icon name="doc" /></span>
              <span className="ct"><b>{c.name}</b><span className="muted">{courseLabel(c)}</span></span>
              <span className={`cb${picked.has(i) ? " on" : ""}`}>{picked.has(i) && <Icon name="check" />}</span>
            </button>
          ))}
        </>
      )}

      <div className="onb-bottom">
        <button className="onb-cta" disabled={!canNext} onClick={next}>
          {step === 4 ? (picked.size > 0 ? `수업 ${picked.size}개 추가하기` : "건너뛰기") : "다음"}
        </button>
        {step === 1 && <button className="plain" onClick={() => { setGender(null); setStep(2); }}>선택하지 않을래요</button>}
      </div>
    </main>
  );
}
