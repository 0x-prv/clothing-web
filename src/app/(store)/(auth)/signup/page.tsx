import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/store/auth-form";

export const metadata: Metadata = { title: "Create account" };

export default function SignupPage({ searchParams }: PageProps<"/signup">) {
  return (
    <div className="mx-auto max-w-sm px-5 pt-16">
      <h1 className="font-serif text-5xl text-center mb-10">Create account</h1>
      <Suspense fallback={<div className="h-80" />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Form({ searchParams }: { searchParams: PageProps<"/signup">["searchParams"] }) {
  const { next } = await searchParams;
  return <AuthForm mode="signup" next={typeof next === "string" ? next : "/account"} />;
}
