import type { AppState, Assignment, FixedEvent, Slot, UserProfile } from "@/types";
import { generateSchedule } from "../scheduler";
import { makeSubtasks } from "./breakdown";
import { classifyPersona } from "../persona";
import { uid } from "../time";
import { defaultSleepBlock } from "../recurring";

/** 데모용 샘플 데이터: 페르소나 "정하은"의 한 주 (완벽주의형·밤 작업, 수·목 저녁 알바) */
export function makeSeed(now: Date): AppState {
  const answers = { startTiming: 2, planKeeping: 1, revising: 0, preferredTime: 2, focus: 1 } as const;
  const cls = classifyPersona({ ...answers });
  const profile: UserProfile = {
    nickname: "하은",
    major: "소프트웨어",
    dailyHours: 4,
    preferredTime: "night",
    focusMinutes: 60,
    answers: { ...answers },
    primaryType: cls.primaryType,
    secondaryType: cls.secondaryType,
    typeSummary: cls.summary,
  };

  const at = (dayOffset: number, h: number, m = 0) => {
    const d = new Date(now);
    d.setDate(d.getDate() + dayOffset);
    d.setHours(h, m, 0, 0);
    return d;
  };

  const fixedEvents: FixedEvent[] = [];
  for (let i = 0; i < 14; i++) {
    const day = at(i, 12).getDay();
    if (day === 1 || day === 3) fixedEvents.push(ev("전공 수업", at(i, 10), at(i, 12), "class"));
    if (day === 2 || day === 4) fixedEvents.push(ev("교양 수업", at(i, 13), at(i, 15), "class"));
    if (day === 3 || day === 4) fixedEvents.push(ev("알바", at(i, 18), at(i, 22), "work"));
  }

  const mk = (title: string, type: Assignment["type"], due: Date): Assignment => ({
    id: uid("as"),
    title,
    dueAt: due.toISOString(),
    type,
    subtasks: makeSubtasks({ title, dueAt: due.toISOString(), type }),
  });
  const assignments = [
    mk("교양 레포트", "report", at(7, 23, 59)),
    mk("전공 코딩 과제", "coding", at(5, 23, 59)),
    mk("팀 발표 준비", "presentation", at(9, 14, 0)),
  ];

  // 지난 2주 완료 기록 (홈의 주간 성장 카드 데모용)
  const history: Slot[] = [];
  for (let i = -13; i <= -1; i++) {
    if (at(i, 12).getDay() === 6) continue; // 토요일은 쉬는 날
    const min = i % 2 === 0 ? 90 : 60;
    const start = at(i, 21);
    history.push({
      id: uid("hist"),
      assignmentId: "history",
      subtaskId: "history",
      title: "지난 작업",
      start: start.toISOString(),
      end: new Date(start.getTime() + min * 60000).toISOString(),
      done: true,
      missed: false,
    });
  }

  const res = generateSchedule({ profile, assignments, doneSlots: [], fixedEvents, now: now.toISOString() });
  return {
    profile,
    assignments: assignments.map((a) => ({
      ...a,
      plan: { ...res.stats[a.id], generatedAt: now.toISOString() },
    })),
    slots: [...history, ...res.slots],
    fixedEvents,
    unavailable: [defaultSleepBlock(uid("un"))],
    corrections: {}, // 완료 기록이 쌓이면 보정 계수가 채워짐 (⑦)
    loadFactor: 1,
    proposal: null,
    feedback: {},
    draft: null,
  };
}

function ev(title: string, s: Date, e: Date, kind: FixedEvent["kind"]): FixedEvent {
  return { id: uid("fx"), title, start: s.toISOString(), end: e.toISOString(), kind };
}
