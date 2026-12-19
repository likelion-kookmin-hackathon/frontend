"use client";
import { useRouter } from "next/navigation";

/** 과제 추가 상단: 뒤로가기 + 제목 + 3단계 표시 */
export default function WizardHeader({ step }: { step: 1 | 2 | 3 }) {
  const router = useRouter();
  const dot = (n: 1 | 2 | 3) => {
    const cls = n < step ? "done" : n === step ? "cur" : "";
    return (
      <span className={`dot ${cls}`} aria-current={n === step ? "step" : undefined}>
        {n < step ? "✓" : n}
      </span>
    );
  };
  return (
    <>
      <div className="wiz-head">
        <button className="back" aria-label="뒤로" onClick={() => router.back()}>
          ‹
        </button>
        <strong>과제 추가</strong>
      </div>
      <div className="stepper" role="group" aria-label={`3단계 중 ${step}단계`}>
        {dot(1)}
        <span className={`line ${step > 1 ? "done" : ""}`} />
        {dot(2)}
        <span className={`line ${step > 2 ? "done" : ""}`} />
        {dot(3)}
      </div>
    </>
  );
}
