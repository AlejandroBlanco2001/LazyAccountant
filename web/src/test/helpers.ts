import { vi } from "vitest";
import type { Account, AccountPurchases, Dashboard, Overview, Trends } from "../types";

/** A minimal Response stand-in for mocking fetch. */
export function jsonResponse(data: unknown, ok = true): Response {
  return {
    ok,
    status: ok ? 200 : 400,
    statusText: ok ? "OK" : "Bad Request",
    json: async () => data,
  } as unknown as Response;
}

/** Stub global fetch, returning the given responses in order (then []). */
export function mockFetch(...responses: Response[]) {
  const fetchMock = vi.fn<typeof fetch>();
  for (const res of responses) fetchMock.mockResolvedValueOnce(res);
  fetchMock.mockResolvedValue(jsonResponse([]));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

export const creditAccount: Account = {
  id: 1,
  name: "Nu Credit",
  last4: "1234",
  purpose: "cards",
  kind: "credit",
  provider: "nubank",
};

const zeroTotals = {
  month_purchased: "0",
  month_installment: "0",
  interest_paid_total: "0",
  committed_debt: "0",
  current_debt: "0",
};

/** A dashboard payload with no data, for the empty state. */
export const emptyDashboard: Dashboard = {
  month: null,
  months_available: [],
  totals: zeroTotals,
  accounts: [],
};

/** Trend series with no data, for the empty state. */
export const emptyTrends: Trends = { accounts: [], monthly_spend: [] };

/** Accumulated position across one card, for the overview panel. */
export const sampleOverview: Overview = {
  accounts: 1,
  total_debt: "750000",
  committed_debt: "250000",
  interest_paid_all_time: "42000",
  credit_used: "750000",
  credit_available: "250000",
  utilization: 0.75,
  open_plans: 2,
  monthly_installment_load: "90000",
  next_due_date: "2025-12-15",
};

/** One financed purchase whose plan changed across two cycles, for timeline tests. */
export const samplePurchases: AccountPurchases[] = [
  {
    account_id: 1,
    name: "Nu Credit",
    purchases: [
      {
        date: "2026-06-01",
        merchant: "Nike",
        amount: "1200000",
        installments_current: 18,
        plan_changed: true,
        months_left: 13,
        cycles: [
          {
            statement_period: "2026-11",
            installments: 24,
            amount_to_pay: "50000",
            interest_charged: "3000",
            remaining_balance: "900000",
          },
          {
            statement_period: "2026-12",
            installments: 18,
            amount_to_pay: "60000",
            interest_charged: "2500",
            remaining_balance: "780000",
          },
        ],
      },
    ],
  },
];

/** Trend series with one credit card across two periods, for chart rendering tests. */
export const sampleTrends: Trends = {
  accounts: [
    {
      account_id: 1,
      name: "Nu Credit",
      kind: "credit",
      points: [
        { period: "2025-10", total_debt: "500000", utilization: 0.5, interest_total: "8000" },
        { period: "2025-11", total_debt: "750000", utilization: 0.75, interest_total: "12000" },
      ],
    },
  ],
  monthly_spend: [
    { month: "2025-10", purchased: "500000", installment: "60000" },
    { month: "2025-11", purchased: "300000", installment: "50000" },
  ],
};

/** A dashboard payload for November with one credit card, for rendering tests. */
export const sampleDashboard: Dashboard = {
  month: "2025-11",
  months_available: [
    { period: "2025-11", start: "2025-10-04", end: "2025-11-03" },
    { period: "2025-10", start: "2025-09-04", end: "2025-10-03" },
  ],
  totals: {
    month_purchased: "300000",
    month_installment: "50000",
    interest_paid_total: "12000",
    committed_debt: "250000",
    current_debt: "750000",
  },
  accounts: [
    {
      account_id: 1,
      name: "Nu Credit",
      last4: "1234",
      kind: "credit",
      period_start: "2025-10-04",
      period_end: "2025-11-03",
      month_purchased: "300000",
      month_installment: "50000",
      month_count: 2,
      interest_paid_total: "12000",
      committed_debt: "250000",
      current_debt: "750000",
      credit_used: "750000",
      credit_available: "250000",
      utilization: 0.75,
      min_payment: "80000",
      last_payment: "80000",
      paying_minimum: true,
      next_due_date: "2025-12-15",
      free_to_spend: "200000",
      prev_purchased: "250000",
    },
  ],
};
