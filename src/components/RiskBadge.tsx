import type { RiskLevel } from "@/types";
import { RISK_COLOR, RISK_LABEL } from "@/lib/labels";

export default function RiskBadge({ level }: { level: RiskLevel }) {
  return (
    <span className="badge" style={{ background: RISK_COLOR[level] }}>
      {RISK_LABEL[level]}
    </span>
  );
}
