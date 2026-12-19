"use client";
import { clearError, useBackendStatus } from "@/lib/backend";
import { USE_MOCK } from "@/lib/api";

/** 실제 서버 모드에서만 보이는 상태 표시: "처리 중…" / 에러 메시지 */
export default function StatusBanner() {
  const { pending, error } = useBackendStatus();
  if (USE_MOCK) return null;
  if (!pending && !error) return null;
  return (
    <div
      role="status"
      style={{
        position: "fixed",
        left: 0,
        right: 0,
        top: 0,
        zIndex: 100,
        display: "flex",
        justifyContent: "center",
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          pointerEvents: "auto",
          maxWidth: 430,
          width: "100%",
          padding: "8px 14px",
          fontSize: 13,
          color: "#fff",
          background: error ? "#d64545" : "#3b6cf6",
          display: "flex",
          gap: 10,
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <span>{error ? error : "서버와 통신 중… (처음엔 최대 1분 걸릴 수 있어요)"}</span>
        {error && (
          <button onClick={clearError} style={{ background: "transparent", color: "#fff", border: "1px solid #fff", borderRadius: 6, padding: "2px 8px" }}>
            닫기
          </button>
        )}
      </div>
    </div>
  );
}
