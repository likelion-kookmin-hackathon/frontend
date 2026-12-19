"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useRequireProfile } from "@/components/useRequireProfile";
import WizardHeader from "@/components/WizardHeader";
import Icon from "@/components/Icon";
import { fmtDate, getNow } from "@/lib/time";
import { parseNotice } from "@/lib/parseNotice";
import { ASSIGNMENT_TYPE_LABEL } from "@/lib/labels";

const WIZARD_KEY = "deadline-nav:wizard";
const NOTICE_KEY = "remind:notice"; // 2단계(info)에서 같은 키로 읽는다

/** 과제 추가 1/3: 과제명 + 과제 공지 입력. 공지에서 유형·마감을 찾아 2단계에 채워 줌 */
export default function NewTaskStep1() {
  const app = useRequireProfile();
  const router = useRouter();
  const [now, setNow] = useState<Date | null>(null);
  const [title, setTitle] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => setNow(getNow()), []);
  if (!app.state.profile || !now) return <main className="app muted">불러오는 중…</main>;

  // 공지에서 찾은 내용 (제목은 직접 입력한 걸 우선)
  const parsed = notice.trim() ? parseNotice(notice, now) : null;
  const canNext = title.trim() !== "" || !!parsed?.title;

  function next() {
    const params = new URLSearchParams();
    const finalTitle = title.trim() || parsed?.title || "";
    params.set("title", finalTitle);
    if (parsed) {
      params.set("type", parsed.type);
      if (parsed.due) params.set("due", parsed.due.toISOString());
    }
    try {
      window.sessionStorage.removeItem(WIZARD_KEY);
      // 공지 원문은 길 수 있어 주소 대신 세션에 넣는다 (과제 상세 '과제 공지'에 보여 줌)
      window.sessionStorage.setItem(NOTICE_KEY, notice.trim());
    } catch {
      /* 무시 */
    }
    router.push(`/tasks/new/info?${params.toString()}`);
  }

  return (
    <main className="app has-cta">
      <WizardHeader step={1} />
      <h1>어떤 과제를 추가할까요?</h1>
      <p className="muted">과제명과 공지를 입력하면 마감과 유형을 찾아 줄게요.</p>

      <div className="field">
        <label htmlFor="t1">과제명</label>
        <input id="t1" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="예) 운영체제 보고서 초안" />
      </div>

      <div className="field">
        <label htmlFor="n1">과제 공지 입력</label>
        <div className="notice-box">
          <span className="pen"><Icon name="pencil" /></span>
          <textarea
            id="n1"
            value={notice}
            onChange={(e) => setNotice(e.target.value)}
            rows={7}
            placeholder={"해당 과목의 과제 관련 공지를 입력해주세요!\n\nEX) 운영과제 제출 안내\n• 제출 기한: 12월 11일(금)까지\n• 제출 방법: 운영과제 자료를 하나의 파일로 정리하여 가상대학 과제제출란에 업로드\n• 반드시 제출 기한을 준수해 주시기 바랍니다."}
          />
        </div>
      </div>

      {parsed && (
        <div className="card">
          <b>공지에서 찾았어요</b>
          <div className="muted" style={{ marginTop: 4 }}>
            {ASSIGNMENT_TYPE_LABEL[parsed.type]} ·{" "}
            {parsed.due
              ? `${fmtDate(parsed.due)} ${String(parsed.due.getHours()).padStart(2, "0")}:${String(parsed.due.getMinutes()).padStart(2, "0")} 마감`
              : "마감을 찾지 못했어요. 다음 단계에서 직접 골라 주세요"}
          </div>
          {parsed.warnings.map((w) => (
            <div key={w} className="note">{w}</div>
          ))}
        </div>
      )}

      <div className="cta-bar">
        <div className="inner">
          <button disabled={!canNext} onClick={next}>
            다음
          </button>
        </div>
      </div>
    </main>
  );
}
