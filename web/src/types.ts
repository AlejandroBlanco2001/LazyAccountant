export type Kind = "debit" | "credit";
export type Provider = "bancolombia" | "nubank" | "rappicard";

export interface Account {
  id: number;
  name: string;
  last4: string;
  purpose: string;
  kind: Kind;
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
