import { type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, useEffect, useState } from "react";

type ResizableOptions = {
  storageKey: string;
  defaultWidth: number;
  minWidth: number;
  maxWidth: number;
  edge: "left" | "right";
  reserveWidth?: number;
  collapseThreshold?: number;
  collapsedWidth?: number;
  collapsed?: boolean;
  canCollapse?: boolean;
  onCollapseChange?: (collapsed: boolean) => void;
};

function readStoredWidth(storageKey: string, defaultWidth: number, minWidth: number, maxWidth: number): number {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return defaultWidth;
    const parsed = Number(raw);
    if (Number.isFinite(parsed)) {
      return Math.round(Math.min(maxWidth, Math.max(minWidth, parsed)));
    }
  } catch {
    // Ignore storage unavailability in restricted contexts.
  }
  return defaultWidth;
}

function saveStoredWidth(storageKey: string, width: number): void {
  try {
    localStorage.setItem(storageKey, String(width));
  } catch {
    // Ignore storage unavailability in restricted contexts.
  }
}

export function useResizableWidth({
  storageKey,
  defaultWidth,
  minWidth,
  maxWidth,
  edge,
  reserveWidth = 520,
  collapseThreshold,
  collapsedWidth,
  collapsed = false,
  canCollapse = false,
  onCollapseChange,
}: ResizableOptions) {
  const [width, setWidth] = useState(() => readStoredWidth(storageKey, defaultWidth, minWidth, maxWidth));
  const [dragWidth, setDragWidth] = useState<number | null>(null);
  const resizing = dragWidth !== null;

  useEffect(() => {
    if (!resizing) return;
    const prev = document.body.style.cursor;
    document.body.style.cursor = "col-resize";
    return () => {
      document.body.style.cursor = prev;
    };
  }, [resizing]);

  const clampWidth = (px: number): number => {
    const viewportCap =
      typeof window !== "undefined" ? Math.max(minWidth, window.innerWidth - reserveWidth) : maxWidth;
    const max = Math.min(maxWidth, viewportCap);
    return Math.round(Math.min(max, Math.max(minWidth, px)));
  };

  const startResize = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    const startX = event.clientX;
    const initial = collapsed && collapsedWidth !== undefined ? collapsedWidth : width;
    let latest = initial;
    setDragWidth(initial);

    const onMove = (moveEvent: PointerEvent) => {
      const delta = edge === "right" ? moveEvent.clientX - startX : startX - moveEvent.clientX;
      const raw = initial + delta;
      if (canCollapse && collapseThreshold !== undefined && collapsedWidth !== undefined && raw < collapseThreshold) {
        latest = collapsedWidth;
      } else {
        latest = clampWidth(raw);
      }
      setDragWidth(latest);
    };

    const onEnd = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onEnd);
      window.removeEventListener("pointercancel", onEnd);
      setDragWidth(null);
      if (canCollapse && collapsedWidth !== undefined && latest <= collapsedWidth) {
        onCollapseChange?.(true);
        return;
      }
      if (canCollapse && collapsed) onCollapseChange?.(false);
      setWidth(latest);
      saveStoredWidth(storageKey, latest);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onEnd);
    window.addEventListener("pointercancel", onEnd);
  };

  const resetWidth = () => {
    if (canCollapse && collapsed) onCollapseChange?.(false);
    setWidth(defaultWidth);
    saveStoredWidth(storageKey, defaultWidth);
  };

  const onHandleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const growKey = edge === "right" ? "ArrowRight" : "ArrowLeft";
    const shrinkKey = edge === "right" ? "ArrowLeft" : "ArrowRight";
    if (event.key === shrinkKey) {
      event.preventDefault();
      const next = clampWidth(width - 16);
      setWidth(next);
      saveStoredWidth(storageKey, next);
    } else if (event.key === growKey) {
      event.preventDefault();
      if (canCollapse && collapsed) onCollapseChange?.(false);
      const base = collapsed ? minWidth : width;
      const next = clampWidth(base + 16);
      setWidth(next);
      saveStoredWidth(storageKey, next);
    } else if (event.key === "Home") {
      event.preventDefault();
      resetWidth();
    }
  };

  return {
    width,
    dragWidth,
    resizing,
    startResize,
    resetWidth,
    onHandleKeyDown,
  };
}
