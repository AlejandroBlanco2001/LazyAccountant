import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { DashboardView } from "./DashboardView";
import {
  emptyDashboard,
  emptyTrends,
  jsonResponse,
  mockFetch,
  sampleDashboard,
  sampleTrends,
} from "../test/helpers";

describe("DashboardView", () => {
  it("prompts to upload when there is no data", async () => {
    mockFetch(jsonResponse(emptyDashboard), jsonResponse(emptyTrends));
    render(<DashboardView />);
    expect(await screen.findByTestId("dashboard-empty")).toBeInTheDocument();
  });

  it("shows the selected month, both spend bases, utilization and the minimum warning", async () => {
    mockFetch(jsonResponse(sampleDashboard), jsonResponse(sampleTrends));
    render(<DashboardView />);

    const picker = await screen.findByTestId<HTMLSelectElement>("dashboard-month");
    expect(picker.value).toBe("2025-11");

    const card = await screen.findByTestId("insight-card");
    expect(card).toHaveTextContent("Nu Credit");
    expect(card).toHaveTextContent("300.000");
    expect(card).toHaveTextContent("50.000");
    expect(screen.getByTestId("insight-utilization")).toHaveTextContent("75%");
    expect(screen.getByTestId("insight-minimum-warning")).toBeInTheDocument();
    // 300000 this cycle vs 250000 last -> +20%.
    expect(screen.getByTestId("spend-delta")).toHaveTextContent("20% vs last");
  });

  it("renders the trend charts once trends load", async () => {
    mockFetch(jsonResponse(sampleDashboard), jsonResponse(sampleTrends));
    render(<DashboardView />);

    expect(await screen.findByTestId("trend-charts")).toBeInTheDocument();
    expect(screen.getByTestId("chart-debt")).toBeInTheDocument();
    expect(screen.getByTestId("chart-spend")).toBeInTheDocument();
    expect(screen.getByTestId("chart-interest")).toBeInTheDocument();
  });
});
