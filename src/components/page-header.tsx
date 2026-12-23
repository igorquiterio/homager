export function PageHeader({ title, detail, children }: { title: string; detail?: string; children?: React.ReactNode }) {
  return (
    <header className="flex items-end justify-between gap-3 pt-6 pb-4">
      <div className="min-w-0">
        <h1 className="truncate text-3xl font-bold">{title}</h1>
        {detail && <p className="text-muted-foreground">{detail}</p>}
      </div>
      {children}
    </header>
  );
}
