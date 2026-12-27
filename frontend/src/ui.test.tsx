import { test, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { Auth } from "./Accounts";
import { Find, Comparison } from "./Analysis";
import { api, Context, type Result } from "./api";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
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
  const post = vi
    .spyOn(api, "post")
    .mockResolvedValue({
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
