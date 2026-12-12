import { Suspense } from "react";
import { CartProvider } from "@/components/store/cart";
import { SiteHeader } from "@/components/store/header";
import { SiteFooter } from "@/components/store/footer";

function HeaderFallback() {
  return <div className="h-16 border-b border-line" />;
}

export default function StoreLayout({ children }: LayoutProps<"/">) {
  return (
    <CartProvider>
      <Suspense fallback={<HeaderFallback />}>
        <SiteHeader />
      </Suspense>
      <main className="flex-1">{children}</main>
      <Suspense>
        <SiteFooter />
      </Suspense>
    </CartProvider>
  );
}
