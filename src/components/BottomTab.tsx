"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon from "./Icon";

const LEFT = [
  { href: "/home", label: "홈", icon: "home" },
  { href: "/calendar", label: "캘린더", icon: "calendar" },
] as const;
const RIGHT = [
  { href: "/study", label: "스터디룸", icon: "users" },
  { href: "/mypage", label: "마이", icon: "user" },
] as const;

/** 하단 탭: 홈 · 캘린더 · (과제 추가) · 스터디룸 · 마이 */
export default function BottomTab() {
  const path = usePathname();
  const item = (t: { href: string; label: string; icon: "home" | "calendar" | "users" | "user" }) => (
    <Link key={t.href} href={t.href} className={path.startsWith(t.href) ? "active" : ""}>
      <Icon name={t.icon} />
      {t.label}
    </Link>
  );
  return (
    <div className="tabs">
      <nav>
        {LEFT.map(item)}
        {/* TODO: 과제 관리 화면이 생기면 /tasks 로 연결 */}
        <Link href="/tasks/new" className="fab">
          <span className="circle">
            <Icon name="plus" />
          </span>
          과제 추가
        </Link>
        {RIGHT.map(item)}
      </nav>
    </div>
  );
}
