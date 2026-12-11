import { useEffect, useState } from "react";
import { persistRead, persistWrite } from "../lib/bridge";
import { guestAvatarUrl } from "../lib/guestAvatar";

const STORE_NAME = "guestAvatar";
const STORE_OWNER = "guest";
const FALLBACK_SEED = "noice-guest";
type StoredAvatar = { seed: string };

function useGuestSeed(): string | null {
  const [seed, setSeed] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    persistRead<StoredAvatar>(STORE_NAME, STORE_OWNER)
      .then(async (stored) => {
        if (stored?.seed) return stored.seed;
        const fresh = crypto.randomUUID();
        await persistWrite(STORE_NAME, { seed: fresh }, STORE_OWNER);
        return fresh;
      })
      .then((value) => {
        if (live) setSeed(value);
      })
      .catch(() => {
        if (live) setSeed(FALLBACK_SEED);
      });
    return () => {
      live = false;
    };
  }, []);
  return seed;
}

export function GuestAvatar() {
  const seed = useGuestSeed();
  const src = guestAvatarUrl(seed ?? FALLBACK_SEED, seed !== null);
  return (
    <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-full" aria-hidden="true">
      <img src={src} alt="" width={40} height={40} />
    </span>
  );
}
