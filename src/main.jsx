import { Component } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./index.css";

class AppErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.error("[GlowCare Render Error]", error);
  }

  render() {
    if (this.state.failed) {
      return (
        <main className="min-h-screen flex items-center justify-center bg-[#f5f3ee] px-6 text-center">
          <div className="max-w-md">
            <h1 className="font-serif-display text-4xl text-[#111615] font-light mb-3">
              GlowCare is temporarily unavailable.
            </h1>
            <p className="text-sm text-[#585b56] mb-5">
              Please refresh the page to reconnect to the studio.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-full bg-[#0b4a41] text-white text-xs font-semibold"
            >
              Refresh
            </button>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("GlowCare root element is missing.");
}

createRoot(rootElement).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>,
);
