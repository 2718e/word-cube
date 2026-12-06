// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";
import type { startApp } from "./app";

const mounted = vi.hoisted(() => vi.fn<typeof startApp>());
vi.mock("./app", () => ({ startApp: mounted }));
afterEach(() => {
  vi.useRealTimers();
  localStorage.clear();
  document.body.replaceChildren();
  mounted.mockReset();
});

it("reconciles saved hidden selection and retains session visibility across app disposal", async () => {
  vi.resetModules();
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 6, 12));
  document.body.innerHTML = '<div id="app"></div>';
  localStorage.setItem("word-cube:selected-puzzle", "christmas-2026");
  const disposers: ReturnType<typeof vi.fn>[] = [];
  mounted.mockImplementation(() => {
    const dispose = vi.fn();
    disposers.push(dispose);
    return { dispose };
  });
  await import("./main");
  expect(mounted).toHaveBeenCalledTimes(1);
  const first = mounted.mock.calls[0];
  expect(first[1].id).toBe("consistent-001");
  expect(localStorage.getItem("word-cube:selected-puzzle")).toBe(
    "consistent-001",
  );
  const catalog = first[3]!;
  catalog.setDebug(true);
  catalog.setFuture(true);
  first[2]!("christmas-2026");
  expect(disposers[0]).toHaveBeenCalledOnce();
  expect(mounted.mock.calls[1][1].id).toBe("christmas-2026");
  expect(mounted.mock.calls[1][3]).toBe(catalog);
  expect(catalog.future).toBe(true);
  mounted.mock.calls[1][2]!("halloween-2026");
  expect(disposers[1]).toHaveBeenCalledOnce();
  expect(catalog.future).toBe(true);
  mounted.mock.calls[2][2]!("christmas-2026");
  catalog.setFuture(false);
  mounted.mock.calls[3][4]!();
  expect(disposers[3]).toHaveBeenCalledOnce();
  expect(mounted.mock.calls[4][1].id).toBe("consistent-001");
  expect(catalog.future).toBe(false);
  // Hidden selection cannot remount; unchanged selection does not dispose again.
  mounted.mock.calls[4][2]!("christmas-2026");
  mounted.mock.calls[4][4]!();
  expect(mounted).toHaveBeenCalledTimes(5);
  expect(disposers[4]).not.toHaveBeenCalled();
});
