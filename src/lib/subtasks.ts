import type { SubTask } from "@/types";

/** 세분화된 작업들의 합계가 totalMin 이 되도록 비율대로 늘리거나 줄인다 (15분 단위) */
export function scaleSubtasks(list: SubTask[], totalMin: number): SubTask[] {
  const active = list.filter((s) => !s.dropped);
  const sum = active.reduce((n, s) => n + s.estimateMin, 0);
  if (sum <= 0 || totalMin <= 0) return list;

  const scaled = list.map((s) =>
    s.dropped ? s : { ...s, estimateMin: Math.max(15, Math.round((s.estimateMin * totalMin) / sum / 15) * 15) },
  );
  // 반올림 오차는 가장 긴 작업에서 보정
  const now = scaled.filter((s) => !s.dropped).reduce((n, s) => n + s.estimateMin, 0);
  const diff = Math.round((totalMin - now) / 15) * 15;
  if (diff !== 0) {
    let best = -1;
    scaled.forEach((s, i) => {
      if (!s.dropped && (best < 0 || s.estimateMin > scaled[best].estimateMin)) best = i;
    });
    if (best >= 0) scaled[best] = { ...scaled[best], estimateMin: Math.max(15, scaled[best].estimateMin + diff) };
  }
  return scaled;
}
