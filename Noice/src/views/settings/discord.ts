import type { DiscordStatus } from "../../lib/bridge";

export type DiscordContext = {
  status: DiscordStatus;
  setEnabled: (enabled: boolean) => void;
};
