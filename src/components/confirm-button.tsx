"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader,
  AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import type { Result } from "@/lib/types";

type Props = React.ComponentProps<typeof Button> & {
  title: string;
  description: string;
  confirm: string;
  onConfirm: () => Promise<Result>;
};

export function ConfirmButton({ title, description, confirm, onConfirm, ...button }: Props) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild><Button type="button" {...button} /></AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="h-11" disabled={pending}>Cancelar</AlertDialogCancel>
          <Button className="h-11" variant="destructive" disabled={pending} onClick={() => startTransition(async () => {
            const result = await onConfirm().catch(() => ({ ok: false as const, error: "Sem conexão. Tente de novo." }));
            if (!result.ok) toast.error(result.error);
            setOpen(false);
          })}>{pending && <Spinner />}{confirm}</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
