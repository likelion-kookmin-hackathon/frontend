"use client";
import { useRouter } from "next/navigation";
import Icon from "./Icon";

/** 온보딩 상단: 뒤로가기 + "n / N" + 진행 막대 */
export default function OnbHeader({ step, total, label, onBack }: { step: number; total: number; label?: string; onBack?: () => void }) {
  const router = useRouter();
  return (
    <>
      <div className="onb-head">
        <button className="icon-btn" aria-label="뒤로" onClick={onBack ?? (() => router.back())}>
          <Icon name="back" />
        </button>
        <span className="onb-step">
          {label ? `${label} ` : ""}
          <b>{step}</b> / {total}
        </span>
      </div>
      <div className="onb-bar" role="progressbar" aria-valuenow={step} aria-valuemax={total}>
        <div style={{ width: `${(step / total) * 100}%` }} />
      </div>
    </>
  );
}
