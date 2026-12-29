import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: "#F8FAFC",
        surface: "#FFFFFF",
        subtle: "#F1F5F9",
        hairline: "#E2E8F0",
        "border-strong": "#CBD5E1",
        ink: {
          primary: "#0F172A",
          secondary: "#475569",
          muted: "#64748B",
        },
        brand: {
          DEFAULT: "#0F4C5C",
          hover: "#0A3744",
          tint: "#E6F0F2",
          border: "#B8D4DA",
        },
        status: {
          safeText: "#15803D",
          safeBg: "#F0FDF4",
          safeBorder: "#BBF7D0",
          upcomingText: "#B45309",
          upcomingBg: "#FFFBEB",
          upcomingBorder: "#FDE68A",
          urgentText: "#B91C1C",
          urgentBg: "#FEF2F2",
          urgentBorder: "#FECACA",
        },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "Inter", "system-ui", "sans-serif"],
        mono: ["var(--font-jetbrains-mono)", "JetBrains Mono", "ui-monospace", "monospace"],
      },
      borderRadius: {
        control: "6px",
        panel: "8px",
      },
      boxShadow: {
        hairline: "0 1px 2px rgba(15, 23, 42, 0.04)",
        overlay:
          "0 1px 2px rgba(15, 23, 42, 0.06), 0 8px 24px -4px rgba(15, 23, 42, 0.08)",
      },
      spacing: {
        18: "4.5rem",
      },
    },
  },
  plugins: [],
};

export default config;
