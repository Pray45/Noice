import { GearSix } from "@phosphor-icons/react";
import { PhoneIcon } from "./PhoneIcon";
import { useNavigation } from "../../stores/navigation";

export function PhoneProfileButton() {
  const navigate = useNavigation((state) => state.navigate);
  return (
    <button
      type="button"
      aria-label="Settings"
      title="Settings"
      onClick={() => navigate({ name: "settings" })}
      className="grid size-11 shrink-0 place-items-center rounded-full text-ink-1 motion-safe:transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
    >
      <PhoneIcon icon={GearSix} />
    </button>
  );
}
