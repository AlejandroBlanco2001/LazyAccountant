import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { App } from "./App";

interface Account {
  id: number;
  name: string;
  last4: string;
  purpose: string;
  kind: "debit" | "credit";
}

function jsonResponse(data: unknown, ok = true): Response {
  return {
    ok,
    status: ok ? 200 : 400,
    statusText: ok ? "OK" : "Bad Request",
    json: async () => data,
  } as unknown as Response;
}

/** Install a fetch mock whose queued responses are returned in order. */
function mockFetch(...responses: Response[]) {
  const fetchMock = vi.fn<typeof fetch>();
  for (const res of responses) fetchMock.mockResolvedValueOnce(res);
  // Fall back to an empty account list for any extra calls.
  fetchMock.mockResolvedValue(jsonResponse([]));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const credit: Account = {
  id: 1,
  name: "Nu Credit",
  last4: "1234",
  purpose: "cards",
  kind: "credit",
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("App shell", () => {
  it("renders the title and both tabs, defaulting to the Accounts view", async () => {
    mockFetch(jsonResponse([]));
    render(<App />);

    expect(await screen.findByTestId("app-title")).toHaveTextContent("LazyAccountant");
    expect(screen.getByTestId("tab-accounts")).toBeInTheDocument();
    expect(screen.getByTestId("tab-upload")).toBeInTheDocument();
    expect(screen.getByTestId("new-account-submit")).toBeInTheDocument();
  });

  it("shows an empty state when there are no accounts", async () => {
    mockFetch(jsonResponse([]));
    render(<App />);

    expect(await screen.findByTestId("accounts-empty")).toBeInTheDocument();
  });

  it("switching to Upload with no accounts prompts you to create one first", async () => {
    mockFetch(jsonResponse([]));
    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByTestId("tab-upload"));
    expect(screen.getByTestId("upload-needs-account")).toBeInTheDocument();
  });
});

describe("Accounts view", () => {
  it("renders existing accounts as cards", async () => {
    mockFetch(jsonResponse([credit]));
    render(<App />);

    const card = within(await screen.findByTestId("account-card"));
    expect(card.getByTestId("account-card-name")).toHaveTextContent("Nu Credit");
    expect(card.getByTestId("account-card-last4")).toHaveTextContent("1234");
    expect(card.getByTestId("account-card-kind")).toHaveTextContent("credit");
    expect(card.getByTestId("account-card-purpose")).toHaveTextContent("cards");
  });

  it("strips non-digits from last4 and caps it at 4 characters", async () => {
    mockFetch(jsonResponse([]));
    const user = userEvent.setup();
    render(<App />);

    const last4 = await screen.findByTestId("new-account-last4");
    await user.type(last4, "12ab3456");
    expect(last4).toHaveValue("1234");
  });

  it("keeps Create disabled and shows an error until last4 is exactly 4 digits", async () => {
    mockFetch(jsonResponse([]));
    const user = userEvent.setup();
    render(<App />);

    const createBtn = await screen.findByTestId("new-account-submit");
    expect(createBtn).toBeDisabled();

    await user.type(screen.getByTestId("new-account-name"), "Nu Credit");
    await user.type(screen.getByTestId("new-account-last4"), "12");
    expect(screen.getByTestId("new-account-last4-error")).toBeInTheDocument();
    expect(createBtn).toBeDisabled();
  });

  it("posts a new account and shows it after a successful create", async () => {
    const fetchMock = mockFetch(
      jsonResponse([]), // initial load
      jsonResponse(credit), // POST /api/accounts
      jsonResponse([credit]), // refresh after create
    );
    const user = userEvent.setup();
    render(<App />);

    await user.type(await screen.findByTestId("new-account-name"), "Nu Credit");
    await user.type(screen.getByTestId("new-account-last4"), "1234");

    const createBtn = screen.getByTestId("new-account-submit");
    expect(createBtn).toBeEnabled();
    await user.click(createBtn);

    await waitFor(() => {
      const post = fetchMock.mock.calls.find(([, init]) => init?.method === "POST");
      expect(post).toBeTruthy();
      expect(post?.[0]).toBe("/api/accounts");
      expect(JSON.parse(post?.[1]?.body as string)).toEqual({
        name: "Nu Credit",
        last4: "1234",
        purpose: "",
        kind: "credit",
      });
    });

    expect(await screen.findByTestId("account-card")).toBeInTheDocument();
  });
});

describe("Upload view", () => {
  it("shows Preview enabled and Import disabled until a statement is parsed", async () => {
    mockFetch(jsonResponse([credit]));
    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByTestId("tab-upload"));
    expect(screen.getByTestId("upload-preview")).toBeEnabled();
    expect(screen.getByTestId("upload-import")).toBeDisabled();
  });

  it("renders a parsed statement's rows in the transaction table", async () => {
    const parseResult = {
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
    mockFetch(jsonResponse([credit]), jsonResponse(parseResult));
    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByTestId("tab-upload"));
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
