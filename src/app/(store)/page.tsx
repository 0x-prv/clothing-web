import { getCategories, getProducts, getSettings, getShopFloors } from "@/lib/data";
import { Shop3DHero } from "@/components/store/shop3d/hero";
import { BenefitsStrip, Lookbook, NewArrivals, ShopByFloor } from "@/components/store/home-sections";

export default async function HomePage() {
  const [s, latest, all, categories, floors] = await Promise.all([
    getSettings(),
    getProducts({ limit: 8 }),
    getProducts(),
    getCategories(),
    getShopFloors(),
  ]);

  return (
    <>
      {floors.length > 0 && (
        <Shop3DHero
          floors={floors}
          storeName={s.store_name}
          signText={s.sign_text?.trim() || [s.store_name, s.tagline].filter(Boolean).join("  •  ")}
          currency={s.currency}
          topOffset={64 + (s.announcement ? 32 : 0)}
        />
      )}
      {s.home_benefits_enabled && <BenefitsStrip s={s} />}
      {s.home_new_enabled && <NewArrivals products={latest} currency={s.currency} />}
      {s.home_floors_enabled && <ShopByFloor s={s} categories={categories} products={all} />}
      {s.home_lookbook_enabled && <Lookbook s={s} />}
    </>
  );
}
