import { isLow } from "@/lib/stock";
import type { Product } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Nível do produto em relação à quantidade ideal, com um traço na mínima. */
export function Level({ product, className }: { product: Product; className?: string }) {
  const { quantity, min_quantity: min, ideal_quantity: ideal } = product;
  if (min === null || ideal === null) return null;
  const percent = (n: number) => `${Math.min(100, (n / ideal) * 100)}%`;
  return (
    <div aria-hidden="true" className={cn("relative h-1.5 rounded-full bg-muted", className)}>
      <div className={cn("h-full rounded-full transition-[width] duration-300", isLow(product) ? "bg-low" : "bg-primary")}
        style={{ width: percent(quantity) }} />
      {min > 0 && <div className="absolute -inset-y-0.5 w-0.5 rounded-full bg-foreground/45" style={{ left: percent(min) }} />}
    </div>
  );
}
