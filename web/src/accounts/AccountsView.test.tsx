import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AccountsView } from "./AccountsView";
import { creditAccount, mockFetch, jsonResponse } from "../test/helpers";

const noop = () => Promise.resolve();

describe("AccountsView", () => {
  it("shows an empty state when there are no accounts", () => {
    render(<AccountsView accounts={[]} onChange={noop} />);
    expect(screen.getByTestId("accounts-empty")).toBeInTheDocument();
  });

  it("renders existing accounts as cards", () => {
    render(<AccountsView accounts={[creditAccount]} onChange={noop} />);

    const card = within(screen.getByTestId("account-card"));
    expect(card.getByTestId("account-card-name")).toHaveTextContent("Nu Credit");
    expect(card.getByTestId("account-card-last4")).toHaveTextContent("1234");
    expect(card.getByTestId("account-card-kind")).toHaveTextContent("credit");
    expect(card.getByTestId("account-card-purpose")).toHaveTextContent("cards");
  });

  it("strips non-digits from last4 and caps it at 4 characters", async () => {
    const user = userEvent.setup();
    render(<AccountsView accounts={[]} onChange={noop} />);

    const last4 = screen.getByTestId("new-account-last4");
    await user.type(last4, "12ab3456");
    expect(last4).toHaveValue("1234");
  });

  it("keeps Create disabled and shows an error until last4 is exactly 4 digits", async () => {
    const user = userEvent.setup();
    render(<AccountsView accounts={[]} onChange={noop} />);

    const createBtn = screen.getByTestId("new-account-submit");
    expect(createBtn).toBeDisabled();

    await user.type(screen.getByTestId("new-account-name"), "Nu Credit");
    await user.type(screen.getByTestId("new-account-last4"), "12");
    expect(screen.getByTestId("new-account-last4-error")).toBeInTheDocument();
    expect(createBtn).toBeDisabled();
  });

  it("posts a new account and notifies the parent to refresh", async () => {
    const fetchMock = mockFetch(jsonResponse(creditAccount));
    const onChange = vi.fn(() => Promise.resolve());
    const user = userEvent.setup();
    render(<AccountsView accounts={[]} onChange={onChange} />);

    await user.type(screen.getByTestId("new-account-name"), "Nu Credit");
    await user.type(screen.getByTestId("new-account-last4"), "1234");
    await user.selectOptions(screen.getByTestId("new-account-provider"), "nubank");

    const createBtn = screen.getByTestId("new-account-submit");
    expect(createBtn).toBeEnabled();
    await user.click(createBtn);

    await waitFor(() => expect(onChange).toHaveBeenCalled());

    const post = fetchMock.mock.calls.find(([, init]) => init?.method === "POST");
    expect(post?.[0]).toBe("/api/accounts");
    expect(JSON.parse(post?.[1]?.body as string)).toEqual({
      name: "Nu Credit",
      last4: "1234",
      purpose: "",
      kind: "credit",
      provider: "nubank",
    });
  });
});
