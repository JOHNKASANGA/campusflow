import Link from "next/link";
import { Suspense } from "react";
import { ui } from "@/app/ui/styles";
import { LoginForm } from "./login-form";

// status comes from /auth/callback; only two fixed values are shown, never raw text.
const STATUS: Record<string, { text: string; cls: string }> = {
  confirmed: { text: "Email confirmed. Log in to continue.", cls: ui.success },
  failed: { text: "That confirmation link is invalid or expired.", cls: ui.error },
};

// Reads the URL at request time, so it sits inside <Suspense> (Cache Components is on).
async function StatusNote({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const { status } = await searchParams;
  const note = typeof status === "string" ? STATUS[status] : undefined;
  return note ? <p className={`${ui.card} ${note.cls}`}>{note.text}</p> : null;
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className={ui.narrow}>
      <h1 className={ui.h1}>Log in</h1>
      <Suspense fallback={null}>
        <StatusNote searchParams={searchParams} />
      </Suspense>
      <LoginForm />
      <p className={ui.muted}>New here? <Link href="/signup" className={ui.link}>Create an account</Link></p>
    </main>
  );
}
