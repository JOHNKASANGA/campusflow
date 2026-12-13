import Link from "next/link";
import { SignupForm } from "./signup-form";

export default function SignupPage() {
  return (
    <main className="max-w-sm mx-auto p-6 flex flex-col gap-4">
      <h1 className="text-xl">Create a CampusFlow account</h1>
      <SignupForm />
      <p>Have an account? <Link href="/login" className="underline">Log in</Link></p>
    </main>
  );
}
