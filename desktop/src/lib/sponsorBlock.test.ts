import { beforeEach, describe, expect, it, vi } from "vitest";

const { fetchMock } = vi.hoisted(() => ({ fetchMock: vi.fn() }));
vi.mock("./ytFetch", () => ({ ytFetch: fetchMock }));
vi.mock("./audio", () => ({ audio: new EventTarget() }));
vi.mock("../stores/settings", () => ({ useSettings: { getState: () => ({ sponsorBlock: true }) } }));

import { clearSponsorBlockCache, fetchSponsorSegments } from "./sponsorBlock";

describe("SponsorBlock", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    clearSponsorBlockCache();
  });

  it("fetches categorized segments and caches by video id", async () => {
    fetchMock.mockResolvedValue({ ok: true, status: 200, json: async () => [{ segment: [1, 4] }] });
    expect(await fetchSponsorSegments("abcdefghijk")).toEqual([{ start: 1, end: 4 }]);
    expect(await fetchSponsorSegments("abcdefghijk")).toEqual([{ start: 1, end: 4 }]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toContain("videoID=abcdefghijk");
    expect(String(fetchMock.mock.calls[0][0])).toContain("categories=");
  });

  it("treats a missing SponsorBlock entry as empty", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 404 });
    await expect(fetchSponsorSegments("abcdefghijk")).resolves.toEqual([]);
  });
});
