import { afterEach, expect, it, vi } from "vitest";
import { startMaintenance } from "./maintenance.js";

afterEach(() => vi.useRealTimers());

it("keeps scheduled tasks independent and drains their final runs", async () => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "performance"] });
  let finish!: () => void;
  const mirror = vi.fn(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
  );
  const purge = vi.fn(() => Promise.resolve());
  const stop = startMaintenance([
    { everyMs: 20, run: mirror },
    { everyMs: 40, run: purge },
  ]);

  await vi.advanceTimersByTimeAsync(100);
  expect(mirror).toHaveBeenCalledTimes(1);
  expect(purge).toHaveBeenCalledTimes(2);
  const settled = vi.fn();
  const drained = stop().then(settled);
  await vi.advanceTimersByTimeAsync(100);
  expect(settled).not.toHaveBeenCalled();
  expect(purge).toHaveBeenCalledTimes(2);
  finish();
  await drained;
  expect(settled).toHaveBeenCalledTimes(1);
});
