import type { NextRequest } from "next/server";
import { searchByName } from "@/lib/catalog";

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (query.length < 3 || query.length > 80) return Response.json({ error: "Digite ao menos 3 letras." }, { status: 400 });
  try {
    return Response.json({ products: await searchByName(query) });
  } catch (error) {
    console.error(error);
    return Response.json({ error: "A busca online não respondeu." }, { status: 502 });
  }
}
