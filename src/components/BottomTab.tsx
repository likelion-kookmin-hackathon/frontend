"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/home", label: "홈" },
  { href: "/calendar", label: "캘린더" },
  { href: "/mypage", label: "마이" },
];

/** 홈 하단 탭 (S-07로 이동하는 캘린더·마이페이지 포함) */
export default function BottomTab() {
  const path = usePathname();
  return (
    <div className="tabs">
      <nav>
        {TABS.map((t) => (
          <Link key={t.href} href={t.href} className={path === t.href ? "active" : ""}>
            {t.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
