/** 작은 꺾은선 그래프 (주간 성장). 값이 전부 0이면 평평한 선 */
export default function Sparkline({ values, width = 150, height = 56 }: { values: number[]; width?: number; height?: number }) {
  const pad = 6;
  const max = Math.max(...values, 1);
  const pts = values.map((v, i) => {
    const x = pad + (i * (width - pad * 2)) / Math.max(values.length - 1, 1);
    const y = height - pad - (v / max) * (height - pad * 2);
    return [x, y] as const;
  });
  const line = pts.map(([x, y]) => `${x},${y}`).join(" ");
  const area = `${pad},${height - pad} ${line} ${width - pad},${height - pad}`;
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label="이번 주 요일별 집중 시간">
      <polygon points={area} fill="rgba(79,99,245,0.12)" />
      <polyline points={line} fill="none" stroke="#4f63f5" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      {pts.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="2.5" fill="#fff" stroke="#4f63f5" strokeWidth="1.5" />
      ))}
    </svg>
  );
}
