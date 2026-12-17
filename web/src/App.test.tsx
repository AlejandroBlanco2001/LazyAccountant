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

    expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent("LazyAccountant");
    expect(screen.getByRole("tab", { name: "Accounts" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Upload" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "New account" })).toBeInTheDocument();
  });

  it("shows an empty state when there are no accounts", async () => {
    mockFetch(jsonResponse([]));
    render(<App />);

    expect(await screen.findByText(/create your first account/i)).toBeInTheDocument();
  });

  it("switching to Upload with no accounts prompts you to create one first", async () => {
    mockFetch(jsonResponse([]));
    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole("tab", { name: "Upload" }));
    expect(screen.getByText(/you need an account before uploading/i)).toBeInTheDocument();
  });
});

describe("Accounts view", () => {
  it("renders existing accounts as cards", async () => {
    mockFetch(jsonResponse([credit]));
    render(<App />);

    const card = within(await screen.findByRole("listitem"));
    expect(card.getByText("Nu Credit")).toBeInTheDocument();
    expect(card.getByText("••1234")).toBeInTheDocument();
    expect(card.getByText("cards")).toBeInTheDocument();
    expect(card.getByText("credit")).toBeInTheDocument();
  });

  it("strips non-digits from last4 and caps it at 4 characters", async () => {
    mockFetch(jsonResponse([]));
    const user = userEvent.setup();
    render(<App />);

    const last4 = await screen.findByLabelText(/last 4 digits/i);
    await user.type(last4, "12ab3456");
    expect(last4).toHaveValue("1234");
  });

  it("keeps Create disabled and shows an error until last4 is exactly 4 digits", async () => {
    mockFetch(jsonResponse([]));
    const user = userEvent.setup();
    render(<App />);

    const createBtn = await screen.findByRole("button", { name: /create account/i });
    expect(createBtn).toBeDisabled();

    await user.type(screen.getByLabelText(/^name$/i), "Nu Credit");
    await user.type(screen.getByLabelText(/last 4 digits/i), "12");
    expect(screen.getByText(/must be exactly 4 digits/i)).toBeInTheDocument();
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

    await user.type(await screen.findByLabelText(/^name$/i), "Nu Credit");
    await user.type(screen.getByLabelText(/last 4 digits/i), "1234");

    const createBtn = screen.getByRole("button", { name: /create account/i });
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

    expect(await screen.findByText("Nu Credit")).toBeInTheDocument();
  });
});

describe("Upload view", () => {
  it("shows Preview enabled and Import disabled until a statement is parsed", async () => {
    mockFetch(jsonResponse([credit]));
    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole("tab", { name: "Upload" }));
    expect(screen.getByRole("button", { name: "Preview" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Import" })).toBeDisabled();
  });
});
