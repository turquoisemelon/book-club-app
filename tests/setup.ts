import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";

// No test should reach the network. Ones that expect a request stub fetch themselves.
beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn((url: unknown) => Promise.reject(new Error(`Unexpected request to ${String(url)}`))),
  );
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
