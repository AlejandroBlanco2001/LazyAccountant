import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DashboardView } from "./DashboardView";
import {
  emptyDashboard,
  jsonResponse,
  mockFetch,
  sampleDashboard,
  sampleOverview,
  sampleTrends,
} from "../test/helpers";

describe("DashboardView", () => {
  it("prompts to upload when there is no data", async () => {
    mockFetch(jsonResponse(emptyDashboard));
    render(<DashboardView />);
    expect(await screen.findByTestId("dashboard-empty")).toBeInTheDocument();
  });

  it("defaults to the Overview sub-view with accumulated totals", async () => {
    mockFetch(jsonResponse(sampleDashboard), jsonResponse(sampleOverview));
    render(<DashboardView />);

    const panel = await screen.findByTestId("overview-panel");
    expect(panel).toHaveTextContent("750.000");
    expect(panel).toHaveTextContent("75%");
  });

  it("shows the selected statement's spend, bases, utilization and minimum warning", async () => {
    mockFetch(jsonResponse(sampleDashboard), jsonResponse(sampleOverview));
    const user = userEvent.setup();
    render(<DashboardView />);

    await user.click(await screen.findByTestId("subtab-statement"));

    const picker = screen.getByTestId<HTMLSelectElement>("dashboard-month");
    expect(picker.value).toBe("2025-11");
    const card = screen.getByTestId("insight-card");
    expect(card).toHaveTextContent("300.000");
    expect(card).toHaveTextContent("50.000");
    expect(screen.getByTestId("insight-utilization")).toHaveTextContent("75%");
    expect(screen.getByTestId("insight-minimum-warning")).toBeInTheDocument();
    expect(screen.getByTestId("spend-delta")).toHaveTextContent("20% vs last");
  });

  it("renders the trend charts in the Trends sub-view", async () => {
    mockFetch(
      jsonResponse(sampleDashboard),
      jsonResponse(sampleOverview),
      jsonResponse(sampleTrends),
    );
    const user = userEvent.setup();
    render(<DashboardView />);

    await user.click(await screen.findByTestId("subtab-trends"));
    expect(await screen.findByTestId("chart-debt")).toBeInTheDocument();
    expect(screen.getByTestId("chart-spend")).toBeInTheDocument();
  });
});
