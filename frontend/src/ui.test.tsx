import { test, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { Auth } from "./Accounts";
import { Find, Comparison } from "./Analysis";
import { api, Context, readinessGate, message, type Result } from "./api";
import axios from "axios";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  sessionStorage.clear();
  vi.restoreAllMocks();
});
test("concurrent requests wait through a slow wake-up and share one health probe", async () => {
  vi.useFakeTimers();
  const check = vi
    .spyOn(axios, "get")
    .mockRejectedValueOnce({ isAxiosError: true, response: { status: 503 } })
    .mockImplementationOnce(
      () =>
        new Promise((resolve) =>
          setTimeout(() => resolve({ data: { status: "UP" } }), 20000),
        ),
    );
  const ready = readinessGate("https://example.invalid/health");
  const first = ready();
  expect(ready()).toBe(first);
  await vi.advanceTimersByTimeAsync(23000);
  await first;
  await ready();
  expect(check).toHaveBeenCalledTimes(2);
});
test("a 100-second cold start does not time out login at 60 seconds", async () => {
  vi.useFakeTimers();
  vi.spyOn(axios, "get").mockImplementation(
    () =>
      new Promise((resolve) =>
        setTimeout(() => resolve({ data: { status: "UP" } }), 100000),
      ),
  );
  const send = vi.fn();
  const result = readinessGate("https://example.invalid/health")().then(send);
  await vi.advanceTimersByTimeAsync(61000);
  expect(send).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(39000);
  await result;
  expect(send).toHaveBeenCalledTimes(1);
});
test("login never sends an old token and preserves a credential error", async () => {
  sessionStorage.setItem("session", JSON.stringify({ token: "old" }));
  const adapter = vi.fn(async (config) => {
    expect(config.headers.Authorization).toBeUndefined();
    throw {
      isAxiosError: true,
      config,
      response: {
        status: 401,
        data: { message: "Incorrect email or password" },
      },
    };
  });
  const result = await api.post("/auth/login", {}, { adapter }).catch(message);
  expect(result).toBe("Incorrect email or password");
  expect(adapter).toHaveBeenCalledTimes(1);
});
const identify = vi.fn();
function view(el: React.ReactNode) {
  render(
    <MemoryRouter>
      <Context.Provider
        value={{
          user: null,
          identify,
          refresh: vi.fn(),
          crops: [{ id: 1, name: "Tomato", active: true }],
          markets: [],
        }}
      >
        {el}
      </Context.Provider>
    </MemoryRouter>,
  );
}
test("login shows pending then error", async () => {
  let reject!: (e: Error) => void;
  vi.spyOn(api, "post").mockReturnValue(new Promise((_, r) => (reject = r)));
  view(<Auth />);
  fireEvent.submit(screen.getByLabelText("Email").closest("form")!);
  expect(screen.getByText("Please wait…")).toBeTruthy();
  reject(new Error());
  expect(await screen.findByRole("alert")).toBeTruthy();
});
test("analysis form passes costs and displays exclusions", async () => {
  vi.spyOn(api, "get").mockResolvedValue({
    data: { total: 1, items: [{ variety: "Standard" }] },
  });
  const post = vi.spyOn(api, "post").mockResolvedValue({
    data: {
      id: 0,
      snapshot: {
        origin: "A",
        results: [],
        explanation: "No eligible markets.",
        warnings: ["Stale quote"],
        input: {},
      },
    },
  });
  view(<Find />);
  await screen.findByText("Standard");
  fireEvent.change(screen.getByLabelText("Rate (₹/km)"), {
    target: { value: 15 },
  });
  fireEvent.submit(screen.getByLabelText("Quantity (kg)").closest("form")!);
  expect(await screen.findByText("Stale quote")).toBeTruthy();
  expect(post).toHaveBeenCalledWith(
    "/recommendations/analyze",
    expect.objectContaining({ quantity: "1000", rate: "15" }),
  );
});
test("compare and remove a market", () => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
      unobserve() {}
    },
  );
  const results = [1, 2, 3].map((id) => ({
    quote: {
      id,
      market: "M" + id,
      modal: 5,
      price_date: "2026-01-01",
      updated_at: "2026-01-01",
    },
    net: 100 - id,
    km: 2,
    revenue: 101,
    perKg: 1,
    extras: 0,
    transport: 1,
  })) as Result[];
  view(<Comparison results={results} />);
  expect(screen.getAllByRole("columnheader")).toHaveLength(4);
  fireEvent.click(screen.getByLabelText("M2"));
  expect(screen.getAllByRole("columnheader")).toHaveLength(3);
});
