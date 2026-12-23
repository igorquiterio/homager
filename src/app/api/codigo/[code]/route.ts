import { normalizeBarcode } from "@/lib/barcode";
import { findByBarcode } from "@/lib/catalog";

// O proxy já exige sessão para /api.
export async function GET(_: Request, { params }: RouteContext<"/api/codigo/[code]">) {
  const code = normalizeBarcode((await params).code);
  if (!code) return Response.json({ error: "Código inválido." }, { status: 400 });
  try {
    return Response.json({ product: await findByBarcode(code) });
  } catch (error) {
    console.error(error);
    return Response.json({ error: "A busca online não respondeu." }, { status: 502 });
  }
}
