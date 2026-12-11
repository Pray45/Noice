import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { GoogleAccountCard, GoogleSignInRow } from "./GoogleAccountCard";
import type { GoogleAccount } from "../lib/bridge";

const bridge = vi.hoisted(() => ({ persistRead: vi.fn(), persistWrite: vi.fn() }));

vi.mock("../lib/bridge", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../lib/bridge")>()),
  persistRead: bridge.persistRead,
  persistWrite: bridge.persistWrite,
}));

const GUEST: GoogleAccount = {
  mode: "guest",
  googleSub: null,
  name: null,
  email: null,
  pictureUrl: null,
  configured: true,
  keyringAvailable: true,
  reconnect: false,
};

const SIGNED_IN: GoogleAccount = {
  mode: "google",
  googleSub: "sub-1",
  name: "Ada Lovelace",
  email: "ada@example.com",
  pictureUrl: "https://img.example/ada.png",
  configured: true,
  keyringAvailable: true,
  reconnect: false,
};

function handlers() {
  return { onSignIn: vi.fn(), onCancelSignIn: vi.fn() };
}

afterEach(() => {
  cleanup();
  bridge.persistRead.mockReset();
  bridge.persistWrite.mockReset();
});

describe("GoogleAccountCard", () => {
  it("shows the guest identity card without a sign-in action on desktop", () => {
    bridge.persistRead.mockResolvedValue({ seed: "seed-1" });
    render(<GoogleAccountCard account={GUEST} signingIn={false} {...handlers()} />);
    expect(screen.getByText("Using Noice as a guest")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Sign in with Google" })).toBeNull();
  });

  it("creates and saves a guest seed when none is stored", async () => {
    bridge.persistRead.mockResolvedValue(null);
    bridge.persistWrite.mockResolvedValue(true);
    render(<GoogleAccountCard account={GUEST} signingIn={false} {...handlers()} />);
    await vi.waitFor(() => expect(bridge.persistWrite).toHaveBeenCalledTimes(1));
    expect(bridge.persistWrite.mock.calls[0]?.[0]).toBe("guestAvatar");
  });

  it("shows the name, email and avatar when signed in", () => {
    render(<GoogleAccountCard account={SIGNED_IN} signingIn={false} {...handlers()} />);
    expect(screen.getByText("Ada Lovelace")).toBeTruthy();
    expect(screen.getByText("ada@example.com")).toBeTruthy();
    expect(document.querySelector("img")?.getAttribute("src")).toBe("https://img.example/ada.png");
    expect(screen.queryByRole("button", { name: "Sign in with Google" })).toBeNull();
  });

  it("falls back to a neutral label and icon when the profile has no name or picture", () => {
    render(<GoogleAccountCard account={{ ...SIGNED_IN, name: null, pictureUrl: null }} signingIn={false} {...handlers()} />);
    expect(screen.getByText("Google account")).toBeTruthy();
    expect(document.querySelector("img")).toBeNull();
  });
});

describe("GoogleSignInRow", () => {
  it("offers sign-in to guests and reports the click", () => {
    const { onSignIn } = handlers();
    render(<GoogleSignInRow account={GUEST} signingIn={false} onSignIn={onSignIn} onCancelSignIn={vi.fn()} />);
    expect(screen.getByText("Google")).toBeTruthy();
    const button = screen.getByRole("button", { name: "Sign in with Google" });
    expect((button as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(button);
    expect(onSignIn).toHaveBeenCalledTimes(1);
  });

  it("disables sign-in with an honest message when this build has no client ID", () => {
    render(<GoogleSignInRow account={{ ...GUEST, configured: false }} signingIn={false} {...handlers()} />);
    const button = screen.getByRole("button", { name: "Sign in with Google" });
    expect((button as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText("Google sign-in isn't available in this build.")).toBeTruthy();
  });

  it("shows the waiting state and cancels the pending sign-in", () => {
    const { onCancelSignIn } = handlers();
    render(<GoogleSignInRow account={GUEST} signingIn={true} onSignIn={vi.fn()} onCancelSignIn={onCancelSignIn} />);
    const waiting = screen.getByRole("button", { name: "Waiting for Google…" });
    expect((waiting as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancelSignIn).toHaveBeenCalledTimes(1);
  });

  it("explains a missing keyring with the PRD text", () => {
    render(<GoogleSignInRow account={{ ...GUEST, keyringAvailable: false }} signingIn={false} {...handlers()} />);
    expect(
      screen.getByText(
        "No keyring found, so Noice can't keep you signed in. Install GNOME Keyring or KWallet, then sign in again.",
      ),
    ).toBeTruthy();
  });

  it("asks guests to sign in again when the stored sign-in can't be read", () => {
    render(<GoogleSignInRow account={{ ...GUEST, reconnect: true }} signingIn={false} {...handlers()} />);
    expect(screen.getByText("Sign in again to reconnect Google.")).toBeTruthy();
  });

  it("is not shown for signed-in accounts", () => {
    const { container } = render(<GoogleSignInRow account={SIGNED_IN} signingIn={false} {...handlers()} />);
    expect(container.textContent).toBe("");
  });
});
