import React from "react";

// Friendly crash screen instead of a blank white page. Your learning
// evidence lives on the server / local cache, so a reload is safe.
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("Alpha Study crashed:", error, info?.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-background">
        <div className="max-w-md w-full text-center space-y-4">
          <div className="text-5xl">🌟</div>
          <h1 className="text-2xl font-semibold">Alpha hit a snag</h1>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Something crashed on this screen — your progress and notes are
            saved, so reloading is safe. If it keeps happening, log out and
            back in, or tell Alpha what you were doing when it broke.
          </p>
          <div className="flex gap-2 justify-center pt-2">
            <button
              onClick={() => window.location.reload()}
              className="inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-500 transition"
            >
              Reload Alpha Study
            </button>
            <button
              onClick={() => { window.location.href = "/"; }}
              className="inline-flex items-center px-4 py-2 text-sm font-medium border rounded-lg hover:bg-muted transition"
            >
              Go home
            </button>
          </div>
        </div>
      </div>
    );
  }
}
