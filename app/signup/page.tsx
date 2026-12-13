import Link from "next/link";
import { ui } from "@/app/ui/styles";
import { SignupForm } from "./signup-form";

export default function SignupPage() {
  return (
    <main className={ui.narrow}>
      <div className="flex flex-col gap-1">
        <h1 className={ui.h1}>Create your account</h1>
        <p className={ui.muted}>We&apos;ll email you a link to confirm it.</p>
      </div>
      <SignupForm />
      <p className={ui.muted}>Have an account? <Link href="/login" className={ui.link}>Log in</Link></p>
    </main>
  );
}
