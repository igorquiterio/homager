import { Logo } from "@/components/logo";
import { Pot } from "@/components/pot";

const SHELF = [
  { category: "Mercearia", quantity: 3 },
  { category: "Frios e laticínios", quantity: 1 },
  { category: "Hortifruti", quantity: 4 },
  { category: "Limpeza", quantity: 2.5 },
  { category: "Higiene", quantity: 0.6 },
].map((item) => ({ ...item, min_quantity: 1, ideal_quantity: 4, units_per_package: null }));

/** Telas de entrada: login, convite e criação da casa. */
export function EntryShell({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col">
      <div className="bg-band pt-[calc(2rem+env(safe-area-inset-top))] text-band-foreground">
        <div className="mx-auto grid max-w-sm gap-10 px-6">
          <p className="flex items-center gap-2.5 font-heading text-xl font-bold tracking-tight"><Logo className="size-9 [&>path:first-child]:fill-band-foreground [&>path:last-child]:stroke-band" /> homager</p>
          <div className="flex items-end justify-between border-b-4 border-band-shelf px-1">
            {SHELF.map((product) => <Pot key={product.category} product={product} className="h-18 w-13 text-foreground max-[340px]:h-14 max-[340px]:w-10" />)}
          </div>
        </div>
        <div className="h-8" />
      </div>
      <div className="mx-auto grid w-full max-w-sm flex-1 content-start gap-7 px-6 pt-8 pb-[calc(2.5rem+env(safe-area-inset-bottom))]">
        <div className="grid gap-3">
          <h1 className="text-4xl leading-tight font-bold">{title}</h1>
          <p className="text-muted-foreground">{text}</p>
        </div>
        {children}
      </div>
    </main>
  );
}
