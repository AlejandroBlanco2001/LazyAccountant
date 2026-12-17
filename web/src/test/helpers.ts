import { vi } from "vitest";
import type { Account } from "../types";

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
};
