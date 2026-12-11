import type { PointerEvent } from "react";
import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Trash } from "@phosphor-icons/react";

const stop = vi.hoisted(() => vi.fn());

vi.mock("motion/react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("motion/react")>()),
  animate: vi.fn(() => ({ stop })),
}));

import { animate } from "motion/react";
import { useSwipeRow } from "./useSwipeRow";

function pointer(clientX: number, timeStamp: number): PointerEvent<HTMLElement> {
  return { button: 0, clientX, clientY: 0, timeStamp } as unknown as PointerEvent<HTMLElement>;
}

afterEach(() => {
  vi.clearAllMocks();
});

describe("useSwipeRow", () => {
  it("stops the snap-back spring when a row is grabbed again", () => {
    const action = { label: "Remove", icon: Trash, run: vi.fn() };
    const { result } = renderHook(() => useSwipeRow(action, undefined, true));

    act(() => {
      result.current.handlers.onPointerDown(pointer(200, 0));
      result.current.handlers.onPointerMove(pointer(120, 16));
      result.current.handlers.onPointerUp(pointer(120, 32));
    });
    expect(animate).toHaveBeenCalled();
    expect(stop).not.toHaveBeenCalled();

    act(() => {
      result.current.handlers.onPointerDown(pointer(120, 400));
    });
    expect(stop).toHaveBeenCalledTimes(1);
  });
});
