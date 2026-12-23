import { NextResponse, type NextRequest } from "next/server";
import { safePath } from "@/lib/redirect";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const next = safePath(searchParams.get("next"));
  const code = searchParams.get("code");
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, request.url));
    console.error("Login recusado", error.message);
  }
  const login = new URL("/login", request.url);
  login.searchParams.set("erro", "1");
  if (next !== "/") login.searchParams.set("next", next);
  return NextResponse.redirect(login);
}
