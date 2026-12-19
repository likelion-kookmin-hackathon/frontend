import type { AssignmentType } from "@/types";

export interface ParsedNotice {
  title: string;
  type: AssignmentType;
  due: Date | null;
  description: string;
  warnings: string[];
}

const WEEKDAY = ["일", "월", "화", "수", "목", "금", "토"];
const NOUN: Record<AssignmentType, string> = {
  report: "보고서",
  coding: "코딩 과제",
  presentation: "발표",
  design: "디자인 과제",
  exam: "시험 준비",
  other: "과제",
};

function detectType(t: string): AssignmentType {
  if (/보고서|레포트|리포트|에세이|논문/.test(t)) return "report";
  if (/코딩|구현|프로그램|소스|코드|깃허브|github/i.test(t)) return "coding";
  if (/발표|PPT|슬라이드|프레젠/i.test(t)) return "presentation";
  if (/시험|퀴즈|중간고사|기말고사/.test(t)) return "exam";
  return "other";
}

const md = (d: Date) => `${d.getMonth() + 1}/${d.getDate()}`;

/**
 * 공지 줄글에서 제목, 유형, 마감을 규칙으로 뽑는다 (백엔드 /assignments/parse 의 목 버전).
 * 못 찾은 것은 비워 두고 warnings 로 알린다.
 */
export function parseNotice(text: string, now: Date): ParsedNotice {
  const warnings: string[] = [];
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  const first = lines[0] ?? "";
  const course = first.match(/^\[([^\]]+)\]/)?.[1];
  const type = detectType(text);
  const title = course ? `${course} ${NOUN[type]}` : first.replace(/\s*(과제\s*)?안내\s*$/, "").slice(0, 40) || "새 과제";

  let due: Date | null = null;
  const base = new Date(now);
  base.setHours(0, 0, 0, 0);

  const rel = text.match(/(다음\s*주|이번\s*주)\s*([월화수목금토일])요일/);
  const mdMatch = text.match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일|(\d{1,2})\/(\d{1,2})/);
  const wd = text.match(/([월화수목금토일])요일(?:\s*까지|\s*자정|\s*\d)/);
  if (rel) {
    const target = WEEKDAY.indexOf(rel[2]);
    const monday = new Date(base);
    monday.setDate(base.getDate() - ((base.getDay() + 6) % 7) + (rel[1].startsWith("다음") ? 7 : 0));
    due = new Date(monday);
    due.setDate(monday.getDate() + ((target + 6) % 7));
    warnings.push(`'${rel[0].replace(/\s+/g, " ")}'을 ${md(due)}로 해석했어요`);
  } else if (mdMatch) {
    const m = Number(mdMatch[1] ?? mdMatch[3]);
    const d = Number(mdMatch[2] ?? mdMatch[4]);
    due = new Date(base.getFullYear(), m - 1, d);
    if (due.getTime() < base.getTime() - 86400000 * 30) due.setFullYear(due.getFullYear() + 1);
  } else if (wd) {
    const target = WEEKDAY.indexOf(wd[1]);
    due = new Date(base);
    due.setDate(base.getDate() + ((target - base.getDay() + 7) % 7 || 7));
    warnings.push(`'${wd[1]}요일'을 ${md(due)}로 해석했어요`);
  }

  if (due) {
    let h = 23;
    let min = 59;
    const hm = text.match(/(오전|오후)?\s*(\d{1,2})\s*(?::|시)\s*(\d{2})?/);
    if (/자정/.test(text)) {
      h = 23;
      min = 59;
      warnings.push(`'자정'을 ${md(due)} 23:59로 해석했어요`);
    } else if (hm && /마감|제출|까지/.test(text)) {
      h = Number(hm[2]) % 24;
      if (hm[1] === "오후" && h < 12) h += 12;
      min = hm[3] ? Number(hm[3]) : 0;
    }
    due.setHours(h, min, 0, 0);
  } else {
    warnings.push("마감일을 찾지 못했어요. 다음 화면에서 직접 입력해 주세요.");
  }

  return { title, type, due, description: lines.slice(1).join(" ").slice(0, 300), warnings };
}
