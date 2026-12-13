// Shared class strings so every page uses the same components. Values come from globals.css @theme.

export const ui = {
  page: "mx-auto w-full max-w-3xl px-4 py-8 flex flex-col gap-8",
  narrow: "mx-auto w-full max-w-sm px-4 py-12 flex flex-col gap-6",
  h1: "text-2xl font-bold tracking-tight",
  h2: "text-lg font-semibold",
  muted: "text-sm text-muted",
  card: "rounded-ui border border-line bg-surface p-4",
  label: "flex flex-col gap-1 text-sm text-muted",
  input:
    "rounded-ui border border-line bg-bg px-3 py-2 text-base text-ink placeholder:text-muted/60 focus:border-accent focus:outline-none",
  button:
    "inline-flex items-center justify-center rounded-ui bg-accent px-4 py-2 font-semibold text-accent-ink hover:brightness-110 disabled:opacity-50",
  buttonGhost:
    "inline-flex items-center justify-center rounded-ui border border-line px-4 py-2 font-medium text-ink hover:border-accent disabled:opacity-50",
  navButton: "rounded-ui border border-line px-3 py-1.5 hover:border-accent cursor-pointer",
  link: "text-accent hover:underline",
  error: "text-sm text-bad",
  success: "text-sm text-ok",
};

const BADGE = {
  ok: "border-ok/40 text-ok",
  warn: "border-warn/40 text-warn",
  bad: "border-bad/40 text-bad",
  neutral: "border-line text-muted",
} as const;

export function badge(tone: keyof typeof BADGE): string {
  return `inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${BADGE[tone]}`;
}
