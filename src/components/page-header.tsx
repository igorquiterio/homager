/** Faixa azul petróleo no topo de cada tela. Os filhos ficam dentro dela, abaixo do título. */
export function PageHeader({ title, detail, before, action, children }: {
  title: string;
  detail?: React.ReactNode;
  before?: React.ReactNode;
  action?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <Band>
      <div className="flex items-center gap-3">
        {before}
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-3xl font-bold">{title}</h1>
          {detail && <p className="text-band-muted">{detail}</p>}
        </div>
        {action}
      </div>
      {children}
    </Band>
  );
}

export function Band({ children }: { children: React.ReactNode }) {
  return (
    <header className="relative isolate grid gap-4 pt-[calc(1.25rem+env(safe-area-inset-top))] pb-5 text-band-foreground">
      <div className="absolute inset-y-0 left-1/2 -z-10 w-screen -translate-x-1/2 bg-band" />
      {children}
    </header>
  );
}
