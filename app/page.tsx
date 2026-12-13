import Link from "next/link";

export default function Home() {
  return (
    <main className="max-w-xl mx-auto p-6 flex flex-col gap-4">
      <h1 className="text-2xl">CampusFlow</h1>
      <p>Run and grow your campus business.</p>
      <div className="flex gap-4">
        <Link href="/store" className="underline">Browse stores</Link>
        <Link href="/signup" className="underline">Sign up</Link>
        <Link href="/login" className="underline">Log in</Link>
        <Link href="/vendor" className="underline">Vendor dashboard</Link>
      </div>
    </main>
  );
}
