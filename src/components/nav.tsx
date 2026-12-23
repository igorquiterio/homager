"use client";

import { HouseIcon, PackageIcon, ScanBarcodeIcon, ShoppingBasketIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/", label: "Estoque", icon: PackageIcon },
  { href: "/lista", label: "Lista", icon: ShoppingBasketIcon },
  { href: "/escanear", label: "Escanear", icon: ScanBarcodeIcon },
  { href: "/casa", label: "Casa", icon: HouseIcon },
];

/** Em rotas com parâmetro o caminho só existe na hora da visita; até lá a barra aparece sem aba marcada. */
export function Nav({ listCount = 0 }: { listCount?: number }) {
  return <Suspense fallback={<Tabs path="" listCount={listCount} />}><CurrentTabs listCount={listCount} /></Suspense>;
}

function CurrentTabs({ listCount }: { listCount: number }) {
  return <Tabs path={usePathname()} listCount={listCount} />;
}

function Tabs({ path, listCount }: { path: string; listCount: number }) {
  return (
    <nav aria-label="Principal" className="fixed inset-x-0 bottom-0 z-20 border-t bg-card pb-[env(safe-area-inset-bottom)]">
      <ul className="mx-auto grid max-w-2xl grid-cols-4">
        {TABS.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? path === "/" || path.startsWith("/produtos") : path.startsWith(href);
          return (
            <li key={href}>
              <Link href={href} aria-current={active ? "page" : undefined}
                className={cn("flex h-16 flex-col items-center justify-center gap-0.5 text-xs font-medium outline-none focus-visible:bg-accent",
                  active ? "text-primary" : "text-muted-foreground")}>
                <span className={cn("relative rounded-full px-4 py-1 transition-colors", active && "bg-secondary")}>
                  <Icon className="size-6" strokeWidth={active ? 2.3 : 1.8} />
                  {href === "/lista" && listCount > 0 && (
                    <span className="absolute -top-1 left-8 min-w-5 rounded-full bg-low px-1 text-center text-[11px] leading-5 font-semibold text-black tabular-nums">
                      {listCount}<span className="sr-only"> itens</span>
                    </span>
                  )}
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
