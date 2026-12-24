import { Component } from "react";
import { RefreshCw, TriangleAlert } from "lucide-react";
import Button from "./Button";

// Keeps one broken page from blanking the whole app. `resetKey` (the route) clears the error when you navigate.
export default class ErrorBoundary extends Component {
  state = { error: null, key: this.props.resetKey };

  static getDerivedStateFromError(error) {
    return { error };
  }

  static getDerivedStateFromProps(props, state) {
    return props.resetKey !== state.key ? { error: null, key: props.resetKey } : null;
  }

  componentDidCatch(error, info) {
    console.error("PeraWise page error:", error, info?.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div role="alert" className="mx-auto mt-16 max-w-md text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400">
          <TriangleAlert className="h-7 w-7" aria-hidden="true" />
        </span>
        <h1 className="mt-4 text-xl font-semibold">Something went wrong on this page</h1>
        <p className="mt-1 text-sm text-navy-500 dark:text-navy-300">Your data is safe. Try again, or reload the app.</p>
        <div className="mt-5 flex justify-center gap-2">
          <Button variant="secondary" onClick={() => this.setState({ error: null })}>Try again</Button>
          <Button icon={RefreshCw} onClick={() => window.location.reload()}>Reload</Button>
        </div>
      </div>
    );
  }
}
