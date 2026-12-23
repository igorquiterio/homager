import { Spinner } from "@/components/ui/spinner";

export default function Loading() {
  return <div role="status" aria-label="Carregando" className="grid min-h-dvh place-items-center"><Spinner className="size-6" /></div>;
}
