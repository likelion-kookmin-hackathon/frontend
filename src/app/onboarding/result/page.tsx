"use client";
import { useRouter } from "next/navigation";
import { useRequireProfile } from "@/components/useRequireProfile";
import Character from "@/components/Character";
import Icon from "@/components/Icon";
import {
  FOCUS_CHIP,
  KEEP_CHIP,
  PERSONA_HOW,
  PERSONA_INFO,
  PERSONA_TAGLINE,
  PREFERRED_TIME_LABEL,
  START_CHIP,
} from "@/lib/labels";
import type { PersonaType } from "@/types";

const ORDER: PersonaType[] = ["planner", "crammer", "perfectionist", "procrastinator"];

/** 온보딩 결과: 내 작업 유형, 답변 요약, AI가 일정을 짜는 방식 */
export default function OnboardingResult() {
  const { state } = useRequireProfile();
  const router = useRouter();
  const p = state.profile;
  if (!p) return <main className="app muted">불러오는 중…</main>;
  const a = p.answers;
  const info = PERSONA_INFO[p.primaryType];
  const focus = ["30분", "1시간", "2시간"][a.focus];
  const fill = (t: string) => t.replace("{time}", PREFERRED_TIME_LABEL[p.preferredTime]).replace("{focus}", focus);
  const chips = [START_CHIP[a.startTiming], KEEP_CHIP[a.planKeeping], `${PREFERRED_TIME_LABEL[p.preferredTime]}에 작업`, FOCUS_CHIP[a.focus]];
  if (a.revising === 0) chips.splice(2, 0, "계속 고치는 편");

  return (
    <main className="app onb result">
      <button className="icon-btn back-abs" aria-label="뒤로" onClick={() => router.push("/onboarding/survey")}>
        <Icon name="back" />
      </button>
      <div className="type-circle"><Character gender={p.gender} size={104} /></div>
      <p className="muted center">{p.nickname}님의 작업 유형은</p>
      <h1 className="type-name">{info.name}</h1>
      <p className="tagline">{PERSONA_TAGLINE[p.primaryType]}</p>

      <div className="type-chips">
        {ORDER.map((t) => (
          <span key={t} className={t === p.primaryType ? "on" : ""}>{PERSONA_INFO[t].name}</span>
        ))}
      </div>

      <section className="why">
        <b>이렇게 답해서 이 유형이 나왔어요</b>
        <div className="why-chips">
          {chips.map((c) => (
            <span key={c}>{c}</span>
          ))}
        </div>
      </section>

      <h2 className="how-h">AI는 이렇게 일정을 짜요</h2>
      <ul className="how">
        {PERSONA_HOW[p.primaryType].map((h) => (
          <li key={h.title}>
            <span className="hi"><Icon name={h.icon} /></span>
            <span>
              <b>{h.title}</b>
              <small>{fill(h.desc)}</small>
            </span>
          </li>
        ))}
      </ul>
      <p className="disc">실제 작업 기록이 쌓이면 유형이 더 정확해지고, 바뀔 수도 있어요.</p>

      <button className="onb-cta" onClick={() => router.push("/onboarding/preparing")}>이 방식으로 시작하기</button>
      <button className="plain center-btn" onClick={() => router.push("/onboarding/survey")}>다시 답하기</button>
    </main>
  );
}
