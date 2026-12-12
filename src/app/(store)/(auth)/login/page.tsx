import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/store/auth-form";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <div className="mx-auto max-w-sm px-5 pt-16">
      <h1 className="font-serif text-5xl text-center mb-10">Log in</h1>
      <Suspense fallback={<div className="h-72" />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Form({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const { next } = await searchParams;
  return <AuthForm mode="login" next={typeof next === "string" ? next : "/account"} />;
}
