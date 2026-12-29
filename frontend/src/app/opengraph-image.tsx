import { ImageResponse } from "next/og";

export const alt = "Clearline — Personal & Household Obligation Ledger";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#F8FAFC",
          padding: "64px 72px",
          fontFamily: "system-ui, -apple-system, sans-serif",
          border: "1px solid #E2E8F0",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
          <div
            style={{
              width: "36px",
              height: "36px",
              backgroundColor: "#0F4C5C",
              borderRadius: "6px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#FFFFFF",
              fontSize: "20px",
              fontWeight: 700,
            }}
          >
            C
          </div>
          <span
            style={{
              fontSize: "24px",
              fontWeight: 600,
              color: "#0F172A",
              letterSpacing: "-0.02em",
            }}
          >
            Clearline
          </span>
          <span
            style={{
              marginLeft: "auto",
              fontSize: "14px",
              fontWeight: 500,
              color: "#0F4C5C",
              border: "1px solid #B8D4DA",
              backgroundColor: "#E6F0F2",
              padding: "6px 14px",
              borderRadius: "6px",
              letterSpacing: "0.06em",
            }}
          >
            OBLIGATION LEDGER
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div
            style={{
              fontSize: "54px",
              fontWeight: 600,
              color: "#0F172A",
              lineHeight: 1.08,
              letterSpacing: "-0.03em",
              maxWidth: "960px",
            }}
          >
            Stop losing money to silent renewals and expired warranties.
          </div>
          <div
            style={{
              fontSize: "24px",
              color: "#475569",
              lineHeight: 1.45,
              maxWidth: "820px",
            }}
          >
            Track recurring subscriptions, free-trial cutoffs, product receipts, and
            critical document renewals with zero bank credentials.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid #E2E8F0",
            paddingTop: "24px",
            fontSize: "16px",
            color: "#64748B",
          }}
        >
          <span>Argon2id Auth · Durable Receipt Storage · Full ZIP Export</span>
          <span style={{ color: "#0F4C5C", fontWeight: 600 }}>
            clearline-saas-blush.vercel.app
          </span>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
