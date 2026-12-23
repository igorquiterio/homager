"use client";

import { Fragment, useLayoutEffect, useState } from "react";

/**
 * Com Cache Components, o Next esconde a tela anterior em vez de desmontá-la, e formulários, filtros e janelas
 * voltariam como foram deixados. Aqui, sair da tela descarta esse estado.
 */
export function FreshVisit({ children }: { children: React.ReactNode }) {
  const [visit, setVisit] = useState(0);
  useLayoutEffect(() => () => setVisit((n) => n + 1), []);
  return <Fragment key={visit}>{children}</Fragment>;
}
