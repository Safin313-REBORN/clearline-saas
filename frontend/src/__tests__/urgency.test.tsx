import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatDaysLabel, getUrgencyTier } from "@/lib/date";

describe("Alert scheduling urgency tiers", () => {
  it("classifies trial cutoffs <= 7 days as urgent", () => {
    expect(getUrgencyTier(-2)).toBe("urgent");
    expect(getUrgencyTier(0)).toBe("urgent");
    expect(getUrgencyTier(5)).toBe("urgent");
    expect(getUrgencyTier(7)).toBe("urgent");
  });

  it("classifies 8-30 days as upcoming and >30 days as safe", () => {
    expect(getUrgencyTier(8)).toBe("upcoming");
    expect(getUrgencyTier(20)).toBe("upcoming");
    expect(getUrgencyTier(30)).toBe("upcoming");
    expect(getUrgencyTier(31)).toBe("safe");
    expect(getUrgencyTier(120)).toBe("safe");
  });

  it("formats countdown labels and renders semantic StatusBadge styling", () => {
    expect(formatDaysLabel(-3)).toBe("3d overdue");
    expect(formatDaysLabel(0)).toBe("Due today");
    expect(formatDaysLabel(1)).toBe("1d left");
    expect(formatDaysLabel(5)).toBe("5d left");

    render(<StatusBadge variant={getUrgencyTier(5)} label={formatDaysLabel(5)} />);
    const badge = screen.getByText("5d left");
    expect(badge).toBeTruthy();
    expect(badge.className).toContain("text-status-urgentText");
  });
});
