import Link from "next/link";
import { Suspense } from "react";
import { LoginForm } from "./login-form";

// status comes from /auth/callback; only two fixed values are shown, never raw text.
const STATUS_TEXT: Record<string, string> = {
  confirmed: "Email confirmed. Log in to continue.",
  failed: "That confirmation link is invalid or expired.",
};

// Reads the URL at request time, so it sits inside <Suspense> (Cache Components is on).
async function StatusNote({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const { status } = await searchParams;
  const note = typeof status === "string" ? STATUS_TEXT[status] : undefined;
  return note ? <p>{note}</p> : null;
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="max-w-sm mx-auto p-6 flex flex-col gap-4">
      <h1 className="text-xl">Log in</h1>
      <Suspense fallback={null}>
        <StatusNote searchParams={searchParams} />
      </Suspense>
      <LoginForm />
      <p>New here? <Link href="/signup" className="underline">Sign up</Link></p>
    </main>
  );
}
