import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex-1 grid place-items-center px-5 py-32 text-center">
      <div>
        <p className="eyebrow text-muted">404</p>
        <h1 className="mt-3 font-serif text-5xl">This page wandered off.</h1>
        <Link href="/shop" className="btn btn-solid mt-8">
          Back to the shop
        </Link>
      </div>
    </div>
  );
}
