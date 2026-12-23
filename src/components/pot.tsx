import {
  BathIcon, BeefIcon, CarrotIcon, CroissantIcon, GlassWaterIcon, type LucideIcon, MilkIcon,
  PackageIcon, PawPrintIcon, SnowflakeIcon, SprayCanIcon, WheatIcon,
} from "lucide-react";
import { isLow } from "@/lib/stock";
import type { Product } from "@/lib/types";
import { cn } from "@/lib/utils";

const ICONS: Record<string, LucideIcon> = {
  "Mercearia": WheatIcon,
  "Hortifruti": CarrotIcon,
  "Carnes": BeefIcon,
  "Frios e laticínios": MilkIcon,
  "Congelados": SnowflakeIcon,
  "Padaria": CroissantIcon,
  "Bebidas": GlassWaterIcon,
  "Limpeza": SprayCanIcon,
  "Higiene": BathIcon,
  "Pets": PawPrintIcon,
};

type Contents = Pick<Product, "category" | "quantity" | "min_quantity" | "ideal_quantity" | "units_per_package">;

/**
 * Pote da despensa: enche conforme a quantidade ideal, com um traço na mínima.
 * Sem reposição automática não há nível para mostrar, e o pote fica neutro.
 */
export function Pot({ product, className }: { product: Contents; className?: string }) {
  const { category, quantity, min_quantity: min, ideal_quantity: ideal } = product;
  const Icon = ICONS[category] ?? PackageIcon;
  const measured = min !== null && ideal !== null && ideal > 0;
  const low = isLow(product);
  const share = (n: number) => Math.min(1, n / ideal!);
  return (
    <span aria-hidden="true" className={cn("relative block h-14 w-11 shrink-0", className)}>
      <span className={cn("absolute inset-x-1 top-0 h-[14%] rounded-t-sm", low ? "bg-low" : "bg-pot-edge")} />
      <span className={cn("absolute inset-x-0 top-[14%] bottom-0 overflow-hidden rounded-t-lg rounded-b-sm border-2 bg-card", low ? "border-low" : "border-pot-edge")}>
        <span className={cn("absolute inset-0 origin-bottom transition-transform duration-300 ease-out",
          low ? "bg-low-fill" : measured ? "bg-pot-fill" : "bg-muted")}
          style={{ transform: `scaleY(${measured ? share(quantity) : 1})` }} />
        {measured && min > 0 && <span className="absolute left-0 h-0.5 w-2 bg-foreground/60" style={{ bottom: `${share(min) * 100}%` }} />}
        <Icon className="absolute inset-0 m-auto size-1/2 text-foreground" strokeWidth={1.8} />
      </span>
    </span>
  );
}
