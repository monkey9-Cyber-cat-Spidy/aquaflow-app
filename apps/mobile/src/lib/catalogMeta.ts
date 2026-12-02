import type { ComponentProps } from "react";
import type { MaterialCommunityIcons } from "@expo/vector-icons";
import type { Product, ProductCategory } from "../../../../packages/shared/src/index";

type IconName = ComponentProps<typeof MaterialCommunityIcons>["name"];

export const categories: { key: ProductCategory; label: string; blurb: string; icon: IconName }[] = [
  { key: "purifiers", label: "Water Purifiers", blurb: "RO, UV, UF & copper", icon: "water-outline" },
  { key: "dispensers", label: "Dispensers", blurb: "Hot, cold & countertop", icon: "cup-water" },
  { key: "filters", label: "Filters & Cartridges", blurb: "Membranes & refills", icon: "filter-variant" },
  { key: "pumps", label: "Pumps & Valves", blurb: "Boosters & controls", icon: "pump" },
  { key: "spares", label: "Spares & Fittings", blurb: "Taps, tubes & parts", icon: "wrench-outline" },
];

export const categoryLabel = (key: string) => categories.find((c) => c.key === key)?.label ?? key;
export const categoryIcon = (key: string): IconName => categories.find((c) => c.key === key)?.icon ?? "water-outline";

/** AI-generated product photos are served from Firebase Hosting, one per SKU. */
export const IMAGE_HOST = "https://<your-firebase-project>.web.app/products/";

export function productImage(p: Pick<Product, "imageUrl" | "sku">): string | null {
  return p.imageUrl && p.imageUrl.startsWith(IMAGE_HOST) ? p.imageUrl : null;
}

/** Short spec chips shown on the product page, derived from the product name/category. */
export function highlights(p: Product): { icon: IconName; label: string }[] {
  const n = p.name.toUpperCase();
  const litres = /(\d+)\s*L\b/.exec(p.name)?.[1];
  const out: { icon: IconName; label: string }[] = [];
  if (p.category === "purifiers") {
    const tech = ["RO", "UV", "UF"].filter((t) => n.includes(t)).join(" + ");
    if (tech) out.push({ icon: "shield-check-outline", label: tech });
    if (n.includes("COPPER")) out.push({ icon: "flask-outline", label: "Copper infused" });
    if (n.includes("ALKALINE")) out.push({ icon: "flask-outline", label: "Alkaline boost" });
    out.push({ icon: "layers-triple-outline", label: "Multi-stage" });
    if (litres) out.push({ icon: "cup-water", label: `${litres} L storage` });
  } else if (p.category === "dispensers") {
    out.push({ icon: "thermometer", label: n.includes("HOT") ? "Hot & cold" : "Ambient" });
    out.push({ icon: "home-outline", label: n.includes("OFFICE") ? "Office use" : "Home use" });
  } else {
    out.push({ icon: "check-decagram-outline", label: "Genuine part" });
    out.push({ icon: "puzzle-outline", label: "Universal fit" });
  }
  out.push({ icon: "truck-fast-outline", label: "Free delivery" });
  return out.slice(0, 4);
}

export const statusSteps = ["confirmed", "processing", "shipped", "delivered"] as const;

export const statusLabel: Record<string, string> = {
  pending_payment: "Awaiting payment",
  confirmed: "Order placed",
  processing: "Packed",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};
