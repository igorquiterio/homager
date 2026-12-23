// O leitor de código de barras usa este arquivo. Servir do próprio site evita depender de uma CDN.
import { copyFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const fromDetector = createRequire(createRequire(import.meta.url).resolve("barcode-detector/ponyfill"));
const reader = dirname(fromDetector.resolve("zxing-wasm/reader/zxing_reader.wasm"));
copyFileSync(join(reader, "zxing_reader.wasm"), join("public", "zxing_reader.wasm"));
