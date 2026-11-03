import React from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { DemoBadge } from "../components/DemoBadge";

describe("DemoBadge Component", () => {
  it("renders DEMO label and accessible aria description by default", () => {
    render(<DemoBadge />);
    const badge = screen.getByText("DEMO");
    expect(badge).toBeDefined();
    expect(badge.getAttribute("aria-label")).toBe("Simulated Demo Data");
  });

  it("renders REAL label when origin is real", () => {
    render(<DemoBadge origin="real" />);
    const badge = screen.getByText("REAL");
    expect(badge).toBeDefined();
    expect(badge.getAttribute("aria-label")).toBe("Verified Real Data");
  });
});
