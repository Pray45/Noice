import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { SpotifyAccount } from "../../lib/bridge";

const bridge = vi.hoisted(() => ({ spotifyStatus: vi.fn() }));

vi.mock("../../lib/bridge", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../lib/bridge")>()),
  spotifyStatus: bridge.spotifyStatus,
}));

import { SpotifySettings } from "./SpotifySettings";

const SIGNED_OUT: SpotifyAccount = {
  ownClientId: null,
  expired: false,
  reconnect: false,
  redirectUri: "http://127.0.0.1/callback",
  configured: false,
  signedIn: false,
  name: null,
};

afterEach(() => {
  cleanup();
  bridge.spotifyStatus.mockReset();
});

describe("SpotifySettings", () => {
  it("keeps own-app setup collapsed until the chevron is pressed", async () => {
    bridge.spotifyStatus.mockResolvedValue(SIGNED_OUT);
    render(<SpotifySettings />);

    const toggle = await screen.findByRole("button", { name: "Use your own Spotify app" });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("button", { name: "Connect Spotify" })).toBeNull();
    expect(screen.queryByLabelText("Client ID")).toBeNull();
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByLabelText("Client ID")).not.toBeNull();
    expect(screen.getByLabelText("Redirect URI").getAttribute("readonly")).not.toBeNull();
    await waitFor(() => expect(screen.getByRole("button", { name: "Save" }).hasAttribute("disabled")).toBe(true));
  });

  it("reveals the Client ID only through the show toggle", async () => {
    bridge.spotifyStatus.mockResolvedValue(SIGNED_OUT);
    render(<SpotifySettings />);
    fireEvent.click(await screen.findByRole("button", { name: "Use your own Spotify app" }));
    const field = screen.getByLabelText("Client ID") as HTMLInputElement;
    expect(field.type).toBe("password");
    fireEvent.click(screen.getByRole("button", { name: "Show Client ID" }));
    expect(field.type).toBe("text");
  });
});
