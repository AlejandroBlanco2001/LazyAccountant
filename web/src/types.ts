export type Kind = "debit" | "credit";
export type Provider = "bancolombia" | "nubank" | "rappicard";

export interface Account {
  id: number;
  name: string;
  last4: string;
  purpose: string;
  kind: Kind;
  provider: Provider;
}

export interface Transaction {
  date: string | null;
  merchant: string;
  amount: string;
  installments: number;
  interest_rate: string;
  amount_to_pay: string;
  interest_charged: string;
  remaining_balance: string;
}

export interface Summary {
  statement_period: string;
  due_date: string | null;
  total_debt: string | null;
  credit_used: string | null;
  credit_available: string | null;
  min_payment: string | null;
  total_payment: string | null;
  interest_total: string | null;
}

export interface ParseResult {
  transactions: Transaction[];
  summary: Summary;
}

export interface AccountInsights {
  account_id: number;
  name: string;
  last4: string;
  kind: Kind;
  period_start: string | null;
  period_end: string | null;
  month_purchased: string;
  month_installment: string;
  month_count: number;
  interest_paid_total: string;
  committed_debt: string;
  current_debt: string | null;
  credit_used: string | null;
  credit_available: string | null;
  utilization: number | null;
  min_payment: string | null;
  last_payment: string | null;
  paying_minimum: boolean | null;
  next_due_date: string | null;
  free_to_spend: string | null;
  prev_purchased: string | null;
}

export interface DashboardTotals {
  month_purchased: string;
  month_installment: string;
  interest_paid_total: string;
  committed_debt: string;
  current_debt: string;
}

export interface PeriodOption {
  period: string;
  start: string | null;
  end: string | null;
}

export interface Dashboard {
  month: string | null;
  months_available: PeriodOption[];
  totals: DashboardTotals;
  accounts: AccountInsights[];
}

export interface TrendPoint {
  period: string;
  total_debt: string | null;
  utilization: number | null;
  interest_total: string | null;
}

export interface AccountTrend {
  account_id: number;
  name: string;
  kind: Kind;
  points: TrendPoint[];
}

export interface MonthlySpend {
  month: string;
  purchased: string;
  installment: string;
}

export interface Trends {
  accounts: AccountTrend[];
  monthly_spend: MonthlySpend[];
}

export interface PurchaseCycle {
  statement_period: string;
  installments: number;
  amount_to_pay: string;
  interest_charged: string;
  remaining_balance: string;
}

export interface PurchaseTimeline {
  date: string | null;
  merchant: string;
  amount: string;
  installments_current: number;
  plan_changed: boolean;
  months_left: number | null;
  cycles: PurchaseCycle[];
}

export interface AccountPurchases {
  account_id: number;
  name: string;
  purchases: PurchaseTimeline[];
}

export interface Overview {
  accounts: number;
  total_debt: string;
  committed_debt: string;
  interest_paid_all_time: string;
  credit_used: string;
  credit_available: string;
  utilization: number | null;
  open_plans: number;
  monthly_installment_load: string;
  next_due_date: string | null;
}
