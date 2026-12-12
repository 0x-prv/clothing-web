export function formatMoney(value: number | string | null | undefined, currency = "PHP") {
  const n = Number(value ?? 0);
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency,
    minimumFractionDigits: n % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(n);
}

export function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Manila",
  }).format(new Date(value));
}

export function slugify(input: string) {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export const ORDER_STATUSES = ["pending", "confirmed", "shipped", "delivered", "cancelled"] as const;
export const PAYMENT_STATUSES = ["pending", "paid", "failed", "refunded"] as const;

export const PAYMENT_LABELS: Record<string, string> = {
  cod: "Cash on Delivery",
  gcash: "GCash",
  maya: "Maya",
};

export function statusTone(status: string) {
  switch (status) {
    case "paid":
    case "delivered":
      return "bg-emerald-50 text-emerald-800 ring-emerald-200";
    case "confirmed":
    case "shipped":
      return "bg-sky-50 text-sky-800 ring-sky-200";
    case "cancelled":
    case "failed":
    case "refunded":
      return "bg-rose-50 text-rose-800 ring-rose-200";
    default:
      return "bg-amber-50 text-amber-800 ring-amber-200";
  }
}
