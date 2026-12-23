/** Só aceita caminhos deste site, para o login não virar um redirecionador aberto. */
export function safePath(next: string | null | undefined) {
  if (!next?.startsWith("/")) return "/";
  const url = new URL(next, "http://interno");
  return url.origin === "http://interno" ? url.pathname + url.search : "/";
}
