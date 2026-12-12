export type StoreSettings = {
  store_id: string;
  store_name: string;
  tagline: string | null;
  logo_url: string | null;
  primary_color: string;
  background_color: string;
  hero_title: string | null;
  hero_subtitle: string | null;
  hero_image_url: string | null;
  announcement: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  address: string | null;
  facebook_url: string | null;
  instagram_url: string | null;
  tiktok_url: string | null;
  currency: string;
  shipping_fee: number;
  free_shipping_min: number | null;
  cod_enabled: boolean;
  gcash_enabled: boolean;
  gcash_name: string | null;
  gcash_number: string | null;
  gcash_qr_url: string | null;
  maya_enabled: boolean;
  maya_name: string | null;
  maya_number: string | null;
  maya_qr_url: string | null;
  shop3d_enabled: boolean;
  floor1_label: string | null;
  floor1_category_id: string | null;
  floor2_label: string | null;
  floor2_category_id: string | null;
  sign_text: string | null;
  home_benefits_enabled: boolean;
  home_benefit_extra: string | null;
  home_new_enabled: boolean;
  home_floors_enabled: boolean;
  floor1_image_url: string | null;
  floor2_image_url: string | null;
  home_lookbook_enabled: boolean;
  lookbook_image_url: string | null;
  lookbook_title: string | null;
  lookbook_text: string | null;
  lookbook_button: string | null;
  lookbook_link: string | null;
};

export type Category = {
  id: string;
  name: string;
  slug: string;
  sort_order: number;
};

export type Variant = {
  id: string;
  product_id: string;
  size: string;
  color: string;
  stock: number;
  sku: string | null;
  sort_order: number;
};

export type Product = {
  id: string;
  category_id: string | null;
  name: string;
  slug: string;
  description: string | null;
  price: number;
  compare_at_price: number | null;
  images: string[];
  is_active: boolean;
  is_featured: boolean;
  created_at: string;
  category?: Pick<Category, "id" | "name" | "slug"> | null;
  variants?: Variant[];
};

export type OrderStatus = "pending" | "confirmed" | "shipped" | "delivered" | "cancelled";
export type PaymentStatus = "pending" | "paid" | "failed" | "refunded";
export type PaymentMethod = "cod" | "gcash" | "maya";

export type OrderItem = {
  id: string;
  product_id: string | null;
  variant_id: string | null;
  product_name: string;
  variant_label: string | null;
  image_url: string | null;
  unit_price: number;
  quantity: number;
  line_total: number;
};

export type Order = {
  id: string;
  order_number: string;
  user_id: string | null;
  customer_name: string;
  email: string;
  phone: string;
  address_line: string;
  city: string;
  province: string;
  postal_code: string | null;
  notes: string | null;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  payment_reference: string | null;
  payment_proof_path: string | null;
  status: OrderStatus;
  subtotal: number;
  shipping_fee: number;
  total: number;
  created_at: string;
  order_items?: OrderItem[];
};

export type Profile = {
  id: string;
  email: string | null;
  full_name: string | null;
  phone: string | null;
  role: "customer" | "admin";
};
