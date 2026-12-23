import { Logo } from "@/components/logo";

/** Telas de entrada: login, convite e criação da casa. */
export function EntryShell({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-8 px-6 py-10">
      <div className="grid gap-4">
        <Logo className="size-14" />
        <h1 className="text-4xl leading-tight font-bold">{title}</h1>
        <p className="text-muted-foreground">{text}</p>
      </div>
      {children}
    </main>
  );
}
