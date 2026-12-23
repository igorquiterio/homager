import { Spinner } from "@/components/ui/spinner";

export default function Loading() {
  return <div className="grid h-[60dvh] place-items-center text-muted-foreground"><Spinner className="size-6" /></div>;
}
