"use client";

// Last-resort page when the root layout itself fails. It replaces the whole document, so it
// can't rely on globals.css; colours are inline copies of the
// @theme tokens in globals.css — bg #011b33, ink #e6edf3, muted #8fa3b8, accent #0ba4db,
// accent-ink #011b33. Update them here if the theme changes.
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100vh", background: "#011b33", color: "#e6edf3", fontFamily: "system-ui, sans-serif" }}>
        <title>CampusFlow — error</title>
        <main style={{ maxWidth: 480, margin: "0 auto", padding: "64px 16px" }}>
          <h1 style={{ fontSize: 24, margin: "0 0 8px" }}>Something went wrong</h1>
          <p style={{ color: "#8fa3b8", margin: "0 0 16px" }}>CampusFlow could not load. Try again in a moment.</p>
          <button
            type="button"
            onClick={() => retry()}
            style={{ background: "#0ba4db", color: "#011b33", border: 0, borderRadius: 8, padding: "8px 16px", fontWeight: 600, cursor: "pointer" }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
