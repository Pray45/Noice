import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { Trash, WifiHigh } from "@phosphor-icons/react";
import { Button } from "../../components/Button";
import { GroupView } from "./SettingsLayout";
import type { SettingsGroup } from "./categories";

afterEach(cleanup);

const group: SettingsGroup = {
  title: "Library",
  rows: [
    { id: "one", icon: WifiHigh, title: "Keep updated", note: "A long note that wraps across the row", control: <Button>Open</Button> },
    { id: "two", icon: Trash, title: "Erase", toggle: { checked: true, onChange: () => {} } },
  ],
};

describe("GroupView on desktop", () => {
  it("renders every row at the same padding inside one box with no dividers", () => {
    const { container } = render(<GroupView group={group} />);
    const section = container.querySelector("section");
    const box = section?.querySelector("[data-group-box]");
    expect(box?.className).toContain("bg-wash");
    expect(box?.querySelectorAll('[class*="py-3"]')).toHaveLength(2);
    expect(section?.querySelector("[class*='divide-']")).toBeNull();
  });

  it("puts the group title above the box, not inside it", () => {
    const { container } = render(<GroupView group={group} />);
    const box = container.querySelector("[data-group-box]");
    expect(box?.querySelector("h2")).toBeNull();
    expect(screen.getByRole("heading", { name: "Library" }).closest("[data-group-box]")).toBeNull();
  });

  it("uses the smaller group heading style on desktop", () => {
    render(<GroupView group={group} />);
    expect(screen.getByRole("heading", { name: "Library" }).className).toContain("text-ink-2");
  });

  it("keeps the group title and note aligned with the page title", () => {
    render(<GroupView group={{ ...group, note: "Shared across devices" }} />);
    expect(screen.getByText("Library").className).not.toContain("px-4");
    expect(screen.getByText("Shared across devices").className).not.toContain("px-4");
  });

  it("keeps the control at its natural size beside a long note", () => {
    render(<GroupView group={group} />);
    const control = screen.getByRole("button", { name: "Open" }).parentElement;
    expect(control?.className).toContain("shrink-0");
  });
});
