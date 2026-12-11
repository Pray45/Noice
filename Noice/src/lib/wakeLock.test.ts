import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const hoisted = vi.hoisted(() => ({ platform: "windows", keepAwake: vi.fn(() => Promise.resolve()) }));

vi.mock("./bridge", () => ({
  get platform() {
    return hoisted.platform;
  },
  playerKeepAwake: hoisted.keepAwake,
}));

import { setKeepAwake } from "./wakeLock";

type FakeSentinel = { release: ReturnType<typeof vi.fn>; released: boolean };

function fakeSentinel(): FakeSentinel {
  const sentinel: FakeSentinel = { released: false, release: vi.fn(async () => {}) };
  sentinel.release.mockImplementation(async () => {
    sentinel.released = true;
  });
  return sentinel;
}

function setWakeLock(request: () => Promise<FakeSentinel>) {
  Object.defineProperty(navigator, "wakeLock", { configurable: true, value: { request } });
}

beforeEach(() => {
  hoisted.platform = "windows";
});

afterEach(async () => {
  await setKeepAwake(false);
  Reflect.deleteProperty(navigator, "wakeLock");
  vi.clearAllMocks();
});

describe("setKeepAwake on desktop", () => {
  it("holds a screen lock while on and releases it when off", async () => {
    const sentinel = fakeSentinel();
    setWakeLock(async () => sentinel);
    await setKeepAwake(true);
    await setKeepAwake(false);
    expect(sentinel.release).toHaveBeenCalledTimes(1);
  });

  it("releases a lock that arrives after keep-awake was turned off", async () => {
    const sentinel = fakeSentinel();
    let resolveRequest: (value: FakeSentinel) => void = () => {};
    setWakeLock(() => new Promise<FakeSentinel>((resolve) => (resolveRequest = resolve)));
    const on = setKeepAwake(true);
    const off = setKeepAwake(false);
    resolveRequest(sentinel);
    await Promise.all([on, off]);
    expect(sentinel.release).toHaveBeenCalledTimes(1);
    expect(sentinel.released).toBe(true);
  });
});
