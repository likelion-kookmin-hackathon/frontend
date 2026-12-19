"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useRequireProfile } from "@/components/useRequireProfile";
import { ASSIGNMENT_TYPE_LABEL } from "@/lib/labels";
import { getNow, toLocalInput } from "@/lib/time";
import type { AssignmentType } from "@/types";

/** S-04 과제 등록: 과제명·설명(B-01), 마감일(B-02), 과제 유형(B-03) -> AI 세분화 + 일정 생성 */
export default function NewTask() {
  const app = useRequireProfile();
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [due, setDue] = useState(() => {
    const d = getNow();
    d.setDate(d.getDate() + 5);
    d.setHours(23, 59, 0, 0);
    return toLocalInput(d);
  });
  const [type, setType] = useState<AssignmentType>("report");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    if (!title.trim() || !due) return;
    setLoading(true);
    setError("");
    try {
      await app.createDraft({
        title: title.trim(),
        description: description.trim() || undefined,
        dueAt: new Date(due).toISOString(),
        type,
      });
      router.push("/tasks/new/plan");
    } catch (e) {
      setError(e instanceof Error ? e.message : "일정을 만들지 못했어요. 다시 시도해 주세요.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="app">
      <h1>새 과제 등록</h1>
      <div className="field">
        <label htmlFor="title">과제명</label>
        <input id="title" value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="desc">과제 설명 (선택)</label>
        <textarea id="desc" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="due">마감일</label>
        <input id="due" type="datetime-local" value={due} onChange={(e) => setDue(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="type">과제 유형</label>
        <select id="type" value={type} onChange={(e) => setType(e.target.value as AssignmentType)}>
          {(Object.keys(ASSIGNMENT_TYPE_LABEL) as AssignmentType[]).map((k) => (
            <option key={k} value={k}>
              {ASSIGNMENT_TYPE_LABEL[k]}
            </option>
          ))}
        </select>
      </div>
      {/* TODO(P2, B-07) 과제 안내문 파일 업로드 */}
      {error && <p className="error">{error}</p>}
      <button className="full" disabled={!title.trim() || loading} onClick={submit}>
        {loading ? "AI가 일정을 만드는 중…" : "일정 만들기"}
      </button>
    </main>
  );
}
