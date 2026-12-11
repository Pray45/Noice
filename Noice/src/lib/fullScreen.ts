import { setFullScreen } from "./bridge";
import { useUI } from "../stores/ui";

export async function changeFullScreen(enabled: boolean): Promise<void> {
  try {
    await setFullScreen(enabled);
  } catch {
    useUI.getState().toast("Couldn't change full screen", "error");
  }
}
