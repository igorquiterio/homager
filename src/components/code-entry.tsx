"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { normalizeBarcode } from "@/lib/barcode";

export function CodeEntry({ onCode, action }: { onCode: (code: string) => void; action: string }) {
  const [text, setText] = useState("");
  const [invalid, setInvalid] = useState(false);

  // Não é um <form> porque também aparece dentro do formulário do produto.
  function submit() {
    const code = normalizeBarcode(text);
    setInvalid(!code);
    if (!code) return;
    onCode(code);
    setText("");
  }

  return (
    <div className="grid gap-1.5">
      <div className="flex gap-2">
        <Input value={text} inputMode="numeric" aria-label="Código de barras" placeholder="Digitar o código de barras"
          className="h-11" aria-invalid={invalid || undefined}
          onChange={(e) => { setText(e.target.value); setInvalid(false); }}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); submit(); } }} />
        <Button type="button" variant="outline" className="h-11" onClick={submit} disabled={!text.trim()}>{action}</Button>
      </div>
      {invalid && <p role="alert" className="text-sm text-destructive">Este código não confere. Veja se todos os números foram digitados.</p>}
    </div>
  );
}
