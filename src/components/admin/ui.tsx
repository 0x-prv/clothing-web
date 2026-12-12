import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { statusTone } from "@/lib/format";

/* Shared look for the admin: calm, roomy, black & white with soft greys. */

export const inputCls =
  "w-full rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 text-sm outline-none transition placeholder:text-neutral-400 focus:border-neutral-900 focus:ring-4 focus:ring-neutral-900/5";
export const labelCls = "block text-sm font-medium text-neutral-800 mb-1.5";
export const helpCls = "mt-1.5 text-xs leading-relaxed text-neutral-500";
export const btnPrimary =
  "inline-flex items-center justify-center gap-2 rounded-full bg-neutral-900 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-neutral-700 disabled:opacity-50";
export const btnSecondary =
  "inline-flex items-center justify-center gap-2 rounded-full border border-neutral-200 bg-white px-5 py-2.5 text-sm font-medium text-neutral-800 transition hover:border-neutral-400 disabled:opacity-50";

export function PageHeader({
  title,
  description,
  action,
  back,
}: {
  title: string;
  description?: string;
  action?: { href: string; label: string; icon?: LucideIcon };
  back?: { href: string; label: string };
}) {
  const Icon = action?.icon;
  return (
    <div className="mb-8">
      {back && (
        <Link href={back.href} className="mb-3 inline-flex items-center gap-1 text-sm text-neutral-500 hover:text-neutral-900">
          ← {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="text-[28px] font-semibold tracking-tight text-neutral-900">{title}</h1>
          {description && <p className="mt-1.5 text-[15px] leading-relaxed text-neutral-500">{description}</p>}
        </div>
        {action && (
          <Link href={action.href} className={btnPrimary}>
            {Icon && <Icon className="h-4 w-4" />}
            {action.label}
          </Link>
        )}
      </div>
    </div>
  );
}

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`rounded-2xl border border-neutral-200/80 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] ${className}`}>
      {children}
    </div>
  );
}

/** A titled group of settings with a plain-language explanation. */
export function Section({
  title,
  description,
  icon: Icon,
  children,
  aside,
}: {
  title: string;
  description?: string;
  icon?: LucideIcon;
  children: React.ReactNode;
  aside?: React.ReactNode;
}) {
  return (
    <Card className="p-6 md:p-7">
      <div className="flex items-start justify-between gap-4 mb-6">
        <div className="flex items-start gap-3">
          {Icon && (
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-neutral-100 text-neutral-700">
              <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
            </span>
          )}
          <div>
            <h2 className="text-base font-semibold text-neutral-900">{title}</h2>
            {description && <p className="mt-0.5 text-sm leading-relaxed text-neutral-500">{description}</p>}
          </div>
        </div>
        {aside}
      </div>
      <div className="space-y-5">{children}</div>
    </Card>
  );
}

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ring-1 ring-inset ${statusTone(status)}`}>
      {status}
    </span>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  href,
}: {
  label: string;
  value: string;
  hint?: string;
  icon: LucideIcon;
  href: string;
}) {
  return (
    <Link href={href} className="group">
      <Card className="p-5 transition group-hover:border-neutral-300 group-hover:shadow-sm">
        <div className="flex items-center justify-between">
          <p className="text-sm text-neutral-500">{label}</p>
          <Icon className="h-4 w-4 text-neutral-400" strokeWidth={1.75} />
        </div>
        <p className="mt-3 text-[28px] font-semibold tracking-tight tabular-nums text-neutral-900">{value}</p>
        {hint && <p className="mt-1 text-xs text-neutral-500">{hint}</p>}
      </Card>
    </Link>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  text,
  action,
}: {
  icon: LucideIcon;
  title: string;
  text: string;
  action?: { href: string; label: string };
}) {
  return (
    <div className="px-6 py-14 text-center">
      <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-neutral-100 text-neutral-500">
        <Icon className="h-5 w-5" strokeWidth={1.75} />
      </span>
      <p className="mt-4 font-medium text-neutral-900">{title}</p>
      <p className="mt-1 text-sm text-neutral-500">{text}</p>
      {action && (
        <Link href={action.href} className={`${btnPrimary} mt-5`}>
          {action.label}
        </Link>
      )}
    </div>
  );
}
