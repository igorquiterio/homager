"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { acceptInvite } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

export function AcceptInvite({ token }: { token: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button className="h-12 text-base" disabled={pending} onClick={() => startTransition(async () => {
      const result = await acceptInvite(token);
      if (!result.ok) return void toast.error(result.error);
      router.replace("/");
    })}>{pending && <Spinner />} Entrar na casa</Button>
  );
}
