import { describe, expect, it } from "vitest";
import { normalizeBarcode } from "./barcode";
import { isPushEndpoint } from "./push-endpoint";
import { safePath } from "./redirect";
import { buildShoppingList, formatPurchase, formatQuantity, isLow, parseQuantity, suggestedPurchase } from "./stock";
import type { Product } from "./types";

const product = (extra: Partial<Product>): Product => ({
  id: "p", name: "Papel higiênico", brand: null, category: "Higiene", unit: "un", units_per_package: null,
  quantity: 0, min_quantity: null, ideal_quantity: null, image_url: null, product_barcodes: [], ...extra,
});

describe("reposição", () => {
  const papel = { min_quantity: 4, ideal_quantity: 16 };
  it("entra na lista ao chegar à mínima, não antes", () => {
    expect(isLow(product({ ...papel, quantity: 5 }))).toBe(false);
    expect(isLow(product({ ...papel, quantity: 4 }))).toBe(true);
    expect(isLow(product({ quantity: 0 }))).toBe(false);
  });
  it("sugere o que falta para a ideal", () => {
    expect(suggestedPurchase(product({ ...papel, quantity: 4 }))).toBe(12);
    expect(suggestedPurchase(product({ ...papel, quantity: 5 }))).toBeNull();
  });
  it("arredonda para pacotes fechados", () => {
    expect(suggestedPurchase(product({ ...papel, quantity: 4, units_per_package: 16 }))).toBe(16);
    expect(suggestedPurchase(product({ ...papel, quantity: 4, units_per_package: 4 }))).toBe(12);
    expect(suggestedPurchase(product({ min_quantity: 0.1, ideal_quantity: 0.4, quantity: 0.1, units_per_package: 0.1 }))).toBe(0.3);
  });
});

describe("lista", () => {
  it("junta automático e manual sem repetir o produto", () => {
    const list = buildShoppingList(
      [product({ id: "a", quantity: 1, min_quantity: 1, ideal_quantity: 3 }), product({ id: "b", quantity: 9 }), product({ id: "c" })],
      [
        { id: "1", product_id: "a", name: null, quantity: 5 },
        { id: "2", product_id: "b", name: null, quantity: 1 },
        { id: "3", product_id: null, name: "Vela", quantity: 1 },
      ],
    );
    expect(list.map((e) => [e.name, e.quantity, e.auto, e.itemId])).toEqual([
      ["Papel higiênico", 5, true, "1"], ["Papel higiênico", 1, false, "2"], ["Vela", 1, false, "3"],
    ]);
  });
});

it("formata e lê quantidades em português", () => {
  expect(formatQuantity(1, "pacote")).toBe("1 pacote");
  expect(formatQuantity(2, "pacote")).toBe("2 pacotes");
  expect(formatQuantity(1.5, "kg")).toBe("1,5 kg");
  expect(formatPurchase(16, "un", 16)).toBe("16 un (1 pacote)");
  expect(formatPurchase(10, "un", 16)).toBe("10 un");
  expect(parseQuantity("1,5")).toBe(1.5);
  for (const bad of ["", "-1", "abc", "1e9", "1,2,3"]) expect(parseQuantity(bad)).toBeNull();
});

it("valida códigos de barras", () => {
  expect(normalizeBarcode("7891000100103")).toBe("7891000100103");
  expect(normalizeBarcode("7891000100104")).toBeNull();
  expect(normalizeBarcode("036000291452")).toBe("0036000291452");
  expect(normalizeBarcode("96385074")).toBe("96385074");
  expect(normalizeBarcode("123")).toBeNull();
});

it("só redireciona para dentro do site", () => {
  expect(safePath("/convite/abc?x=1")).toBe("/convite/abc?x=1");
  for (const bad of ["https://mal.com", "//mal.com", "/\\mal.com", null, "javascript:alert(1)"]) expect(safePath(bad)).toBe("/");
});

it("só envia push para serviços conhecidos", () => {
  expect(isPushEndpoint("https://web.push.apple.com/abc")).toBe(true);
  expect(isPushEndpoint("https://fcm.googleapis.com/fcm/send/x")).toBe(true);
  for (const bad of ["https://169.254.169.254/", "http://fcm.googleapis.com/x", "https://evilfcm.googleapis.com.mal.com/", "x"]) {
    expect(isPushEndpoint(bad)).toBe(false);
  }
});
