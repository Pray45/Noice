import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { PhoneProfileButton } from "./PhoneProfileButton";
import { useNavigation } from "../../stores/navigation";

beforeEach(() => {
  useNavigation.setState({ view: { name: "home" }, navPast: [], navFuture: [], pendingScroll: null });
});

afterEach(cleanup);

describe("PhoneProfileButton", () => {
  it("is a labelled 44px target", () => {
    render(<PhoneProfileButton />);
    const button = screen.getByRole("button", { name: "Settings" });
    expect(button.className).toContain("size-11");
  });

  it("opens settings when tapped", () => {
    render(<PhoneProfileButton />);
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    expect(useNavigation.getState().view).toEqual({ name: "settings" });
  });
});
