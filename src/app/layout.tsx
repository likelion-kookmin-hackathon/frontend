import type { Metadata } from "next";
import "./globals.css";
import { AppProvider } from "@/lib/store";
import StatusBanner from "@/components/StatusBanner";

export const metadata: Metadata = {
  title: "AI 마감 내비게이션",
  description: "계획이 틀어져도 마감은 지켜주는 대학생 과제 전용 AI 마감 내비게이션",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <head>
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.min.css"
        />
      </head>
      <body>
        <AppProvider>
          <StatusBanner />
          {children}
        </AppProvider>
      </body>
    </html>
  );
}
