import { Component, type ErrorInfo, type ReactNode } from "react";
import { Warning } from "@phosphor-icons/react";
import { Icon } from "./Icon";
import { reportCrash } from "../lib/crashReport";

type ErrorBoundaryProps = {
  children: ReactNode;
  resetKey?: string;
  scope?: "root" | "view";
};

type ErrorBoundaryState = {
  error: Error | null;
  componentStack: string;
};

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null, componentStack: "" };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    this.setState({ componentStack: info.componentStack ?? "" });
    console.error("[noice] renderer crashed:", error, info.componentStack);
    reportCrash(error);
  }

  componentDidUpdate(previous: ErrorBoundaryProps) {
    if (previous.resetKey !== this.props.resetKey && this.state.error) {
      this.setState({ error: null, componentStack: "" });
    }
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    const scope = this.props.scope ?? "root";

    return (
      <div
        className={`${
          scope === "root" ? "h-screen w-screen" : "h-full w-full"
        } grid place-items-center bg-base text-ink-1`}
      >
        <div className="animate-fade-in max-w-md px-6 text-center">
          <div className="mx-auto mb-5 w-fit text-ink-2">
            <Icon icon={Warning} size={24} />
          </div>
          <h1 className="mb-2 font-display text-lg font-bold text-ink-1">
            Something went wrong
          </h1>
          <p className="mb-1.5 text-sm text-ink-2">
            Noice hit an unexpected error. Your library is safe. Reloading usually fixes it.
          </p>
          <details className="mt-4 text-left">
            <summary className="cursor-pointer select-none text-xs text-ink-2 transition-colors hover:text-ink-1">
              Technical details
            </summary>
            <p className="mt-2 break-words rounded-lg border border-separator bg-ink-1/[0.06] p-3 text-xs text-ink-2">
              {error.message}
            </p>
          </details>
          <div className="mt-6 flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={() =>
                void navigator.clipboard
                  .writeText(`${error.message}

${this.state.componentStack}`)
                  .catch(() => {})
              }
              className="rounded-full px-4 py-2.5 text-sm font-medium text-ink-2 transition-colors hover:bg-hover hover:text-ink-1"
            >
              Copy details
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-on-primary transition-opacity hover:opacity-90"
            >
              Reload Noice
            </button>
          </div>
        </div>
      </div>
    );
  }
}
