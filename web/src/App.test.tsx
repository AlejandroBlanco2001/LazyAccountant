import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { App } from "./App";
import {
  creditAccount,
  emptyDashboard,
  emptyTrends,
  mockFetch,
  jsonResponse,
} from "./test/helpers";

describe("App shell", () => {
  it("renders the title and all tabs, defaulting to the Dashboard view", async () => {
    mockFetch(jsonResponse(emptyDashboard), jsonResponse(emptyTrends));
    render(<App />);

    expect(await screen.findByTestId("app-title")).toHaveTextContent("LazyAccountant");
    expect(screen.getByTestId("tab-dashboard")).toBeInTheDocument();
    expect(screen.getByTestId("tab-accounts")).toBeInTheDocument();
    expect(screen.getByTestId("tab-upload")).toBeInTheDocument();
    expect(await screen.findByTestId("dashboard-empty")).toBeInTheDocument();
  });

  it("switches to the Accounts view when the Accounts tab is clicked", async () => {
    mockFetch(
      jsonResponse(emptyDashboard),
      jsonResponse(emptyTrends),
      jsonResponse([creditAccount]),
    );
    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByTestId("tab-accounts"));
    expect(screen.getByTestId("new-account-submit")).toBeInTheDocument();
  });

  it("switches to the Upload view when the Upload tab is clicked", async () => {
    mockFetch(
      jsonResponse(emptyDashboard),
      jsonResponse(emptyTrends),
      jsonResponse([creditAccount]),
    );
    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByTestId("tab-upload"));
    expect(screen.getByTestId("upload-preview")).toBeInTheDocument();
    expect(screen.queryByTestId("new-account-submit")).not.toBeInTheDocument();
  });
});
