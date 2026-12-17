import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { UploadView } from "./UploadView";
import type { ParseResult } from "../types";
import { creditAccount, mockFetch, jsonResponse } from "../test/helpers";

const noop = () => {};

describe("UploadView", () => {
  it("prompts to create an account first when there are none", async () => {
    const goToAccounts = vi.fn();
    const user = userEvent.setup();
    render(<UploadView accounts={[]} goToAccounts={goToAccounts} />);

    expect(screen.getByTestId("upload-needs-account")).toBeInTheDocument();
    await user.click(screen.getByTestId("upload-create-account"));
    expect(goToAccounts).toHaveBeenCalled();
  });

  it("shows Preview enabled and Import disabled until a statement is parsed", () => {
    render(<UploadView accounts={[creditAccount]} goToAccounts={noop} />);

    expect(screen.getByTestId("upload-preview")).toBeEnabled();
    expect(screen.getByTestId("upload-import")).toBeDisabled();
  });

  it("renders a parsed statement's rows in the transaction table", async () => {
    const parseResult: ParseResult = {
      transactions: [
        {
          date: "2026-01-05",
          merchant: "Store A",
          amount: "10000",
          installments: 1,
          interest_rate: "0",
          amount_to_pay: "10000",
          interest_charged: "0",
          remaining_balance: "0",
        },
        {
          date: "2026-01-06",
          merchant: "Store B",
          amount: "20000",
          installments: 3,
          interest_rate: "2.5",
          amount_to_pay: "7000",
          interest_charged: "500",
          remaining_balance: "14000",
        },
      ],
      summary: {
        statement_period: "2026-01",
        due_date: "2026-02-01",
        total_debt: null,
        credit_used: null,
        credit_available: null,
        min_payment: null,
        total_payment: null,
        interest_total: null,
      },
    };
    mockFetch(jsonResponse(parseResult));
    const user = userEvent.setup();
    render(<UploadView accounts={[creditAccount]} goToAccounts={noop} />);

    const pdf = new File(["%PDF-1.4"], "statement.pdf", { type: "application/pdf" });
    await user.upload(screen.getByTestId("upload-file"), pdf);
    await user.click(screen.getByTestId("upload-preview"));

    const table = await screen.findByTestId("transaction-table");
    // Table rows are selected by class, per the testing convention.
    const rows = table.querySelectorAll("tr.tx-row");
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent("Store A");
    expect(rows[1]).toHaveTextContent("Store B");
  });
});
