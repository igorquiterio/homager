"use client";

import { MinusIcon, PlusIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatNumber, parseQuantity } from "@/lib/stock";

/** Campo com − e +. Enquanto o texto não for um número, onChange recebe null. */
export function QuantityInput({ id, label, value, onChange, step = 1, min = 0 }: {
  id?: string;
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  step?: number;
  min?: number;
}) {
  const show = (n: number | null) => (n === null ? "" : formatNumber(n).replaceAll(".", ""));
  const [text, setText] = useState(show(value));
  const [last, setLast] = useState(value);
  if (value !== last) {
    setLast(value);
    if (value !== parseQuantity(text) && value !== null) setText(show(value));
  }

  const move = (delta: number) => onChange(Math.max(min, Math.round(((value ?? 0) + delta) * 1000) / 1000));

  return (
    <div className="flex items-center gap-1.5">
      <Button type="button" variant="outline" size="icon" className="size-10 shrink-0" aria-label={`Diminuir ${label}`}
        disabled={value !== null && value <= min} onClick={() => move(-step)}>
        <MinusIcon />
      </Button>
      <Input id={id} inputMode="decimal" aria-label={id ? undefined : label} className="h-10 w-18 px-1 text-center tabular-nums"
        aria-invalid={value === null || undefined} value={text} onFocus={(e) => e.target.select()}
        onChange={(e) => {
          setText(e.target.value);
          const parsed = parseQuantity(e.target.value);
          setLast(parsed);
          onChange(parsed);
        }} />
      <Button type="button" variant="outline" size="icon" className="size-10 shrink-0" aria-label={`Aumentar ${label}`}
        onClick={() => move(step)}>
        <PlusIcon />
      </Button>
    </div>
  );
}
