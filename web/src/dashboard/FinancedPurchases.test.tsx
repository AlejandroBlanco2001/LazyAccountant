import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { FinancedPurchases } from "./FinancedPurchases";
import { jsonResponse, mockFetch, samplePurchases } from "../test/helpers";

describe("FinancedPurchases", () => {
  it("renders nothing when there are no financed purchases", async () => {
    mockFetch(jsonResponse([]));
    const { container } = render(<FinancedPurchases />);
    await Promise.resolve();
    expect(container.querySelector('[data-testid="financed-purchases"]')).toBeNull();
  });

  it("lists a purchase and flags a changed plan", async () => {
    mockFetch(jsonResponse(samplePurchases));
    render(<FinancedPurchases />);

    const row = await screen.findByTestId("purchase-row");
    expect(row).toHaveTextContent("Nike");
    expect(row).toHaveTextContent("18 cuotas");
    expect(row).toHaveTextContent("13 mo");
    expect(screen.getByTestId("plan-changed")).toBeInTheDocument();
  });
});
