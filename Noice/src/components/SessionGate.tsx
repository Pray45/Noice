import { useEffect } from "react";
import App from "../App";
import { introDone } from "../lib/bridge";

export function SessionGate() {
  useEffect(() => {
    void introDone().catch(() => {});
  }, []);

  return <App />;
}
