/* eslint-disable @next/next/no-img-element */
type Gender = "female" | "male";

/** 사용자 캐릭터 (피그마 최종). 성별을 고르지 않았으면 여자 캐릭터 */
export default function Character({ gender, size = 96, className }: { gender?: Gender | null; size?: number; className?: string }) {
  const g = gender === "male" ? "male" : "female";
  return (
    <img
      src={`/char/${g}.png`}
      alt={g === "male" ? "남자 캐릭터" : "여자 캐릭터"}
      width={size}
      height={size}
      className={className ?? "char-img"}
      draggable={false}
    />
  );
}
