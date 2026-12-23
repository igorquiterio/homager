"use client";

import { CameraOffIcon, FlashlightIcon } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { normalizeBarcode } from "@/lib/barcode";
import { cn } from "@/lib/utils";

const PAUSE_SAME_CODE = 2000;

// Os códigos de venda (EAN e UPC) identificam o produto. Os outros são da fábrica ou do transporte:
// aparecem na embalagem, mas não dizem o que é, então só servem para orientar quem está lendo.
const RETAIL = ["ean_13", "ean_8", "upc_a"] as const;
const INTERNAL = ["itf", "code_128", "code_39"] as const;
const READS_BEFORE_HINT = 4;

function cameraError(error: unknown) {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError") return "A câmera está bloqueada para este site. Libere nas configurações do navegador ou digite o código abaixo.";
  if (name === "NotFoundError") return "Nenhuma câmera encontrada. Digite o código abaixo.";
  return "Não foi possível abrir a câmera. Digite o código abaixo.";
}

/** Lê códigos sem parar. O mesmo código só conta de novo depois de sair da frente da câmera por um instante. */
export function Scanner({ onCode, className }: { onCode: (code: string) => void; className?: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const track = useRef<MediaStreamTrack | null>(null);
  const [status, setStatus] = useState<"opening" | "reading" | "error">("opening");
  const [message, setMessage] = useState("");
  const [torch, setTorch] = useState<boolean | null>(null);
  const [flash, setFlash] = useState(0);
  const [internal, setInternal] = useState(false);

  const emit = useEffectEvent((code: string) => {
    navigator.vibrate?.(60);
    setFlash((n) => n + 1);
    onCode(code);
  });

  useEffect(() => {
    let stopped = false;
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout>;
    let audio: AudioContext | undefined;

    const beep = () => {
      try {
        audio ??= new AudioContext();
        const tone = audio.createOscillator();
        const gain = audio.createGain();
        gain.gain.value = 0.08;
        tone.frequency.value = 1200;
        tone.connect(gain).connect(audio.destination);
        tone.start();
        tone.stop(audio.currentTime + 0.08);
      } catch {
        // Sem som: a vibração e o destaque na tela já confirmam a leitura.
      }
    };

    (async () => {
      try {
        if (!navigator.mediaDevices) throw new Error("Câmera indisponível fora de HTTPS");
        const [media, { BarcodeDetector, prepareZXingModule }] = await Promise.all([
          navigator.mediaDevices.getUserMedia({
            audio: false,
            video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
          }).then((s) => (stream = s)),
          import("barcode-detector/ponyfill"),
        ]);
        const element = video.current;
        if (stopped || !element) return media.getTracks().forEach((t) => t.stop());
        prepareZXingModule({
          overrides: { locateFile: (path: string, prefix: string) => (path.endsWith(".wasm") ? "/zxing_reader.wasm" : prefix + path) },
        });
        const detector = new BarcodeDetector({ formats: [...RETAIL, ...INTERNAL] });
        element.srcObject = media;
        await element.play();
        track.current = media.getVideoTracks()[0];
        const capabilities = track.current.getCapabilities?.() as { torch?: boolean } | undefined;
        if (capabilities?.torch) setTorch(false);

        const seen = new Map<string, number>();
        let failures = 0;
        let internalReads = 0;
        let quietReads = 0;
        const read = async () => {
          if (stopped) return;
          try {
            if (element.readyState >= 2 && !document.hidden) {
              const results = await detector.detect(element);
              if (stopped) return;
              const retail = results.filter((r) => (RETAIL as readonly string[]).includes(r.format));
              for (const { rawValue } of retail) {
                const code = normalizeBarcode(rawValue);
                if (!code) continue;
                const now = Date.now();
                if (now - (seen.get(code) ?? 0) > PAUSE_SAME_CODE) {
                  beep();
                  emit(code);
                }
                seen.set(code, now);
              }
              // Uma leitura solta pode ser ruído; várias seguidas são mesmo um código interno.
              if (retail.length) internalReads = 0;
              else if (results.length) internalReads++;
              quietReads = results.length ? 0 : quietReads + 1;
              if (quietReads > 15) internalReads = 0;
              setInternal(internalReads >= READS_BEFORE_HINT);
              failures = 0;
              setStatus("reading");
            }
          } catch (error) {
            // Um quadro ruim não importa; vários seguidos significam que o leitor não carregou.
            if (++failures >= 5) {
              console.error(error);
              setMessage("O leitor não carregou. Confira a conexão e abra a tela de novo, ou digite o código abaixo.");
              setStatus("error");
              return;
            }
          }
          timer = setTimeout(read, 150);
        };
        read();
      } catch (error) {
        if (stopped) return;
        stream?.getTracks().forEach((t) => t.stop());
        setMessage(cameraError(error));
        setStatus("error");
      }
    })();

    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
      audio?.close();
    };
  }, []);

  return (
    <div className={cn("relative aspect-4/3 overflow-hidden rounded-xl bg-black text-white", className)}>
      <video ref={video} muted playsInline className="size-full object-cover" aria-label="Imagem da câmera" />
      {status === "opening" && (
        <div className="absolute inset-0 grid place-content-center justify-items-center gap-2 text-sm">
          <Spinner className="size-6" /> Abrindo a câmera
        </div>
      )}
      {status === "error" && (
        <div role="alert" className="absolute inset-0 grid place-content-center justify-items-center gap-3 bg-black p-6 text-center text-sm">
          <CameraOffIcon className="size-7" />
          <p className="max-w-xs">{message}</p>
        </div>
      )}
      {status === "reading" && (
        <>
          <div className="pointer-events-none absolute inset-x-[12%] inset-y-[24%]">
            {["top-0 left-0 rounded-tl-xl border-t-4 border-l-4", "top-0 right-0 rounded-tr-xl border-t-4 border-r-4",
              "bottom-0 left-0 rounded-bl-xl border-b-4 border-l-4", "right-0 bottom-0 rounded-br-xl border-r-4 border-b-4"].map((corner) => (
              <span key={corner} className={cn("absolute size-9 border-white", corner)} />
            ))}
          </div>
          {internal && (
            <p role="status" className="absolute inset-x-3 top-3 rounded-lg bg-black/80 p-3 text-sm">
              Este é um código interno da fábrica. Procure o código com 13 números embaixo das barras, às vezes na caixa.
            </p>
          )}
          {flash > 0 && <div key={flash} className="pointer-events-none absolute inset-0 animate-out bg-primary/60 fade-out fill-mode-forwards duration-300" />}
        </>
      )}
      {torch !== null && status === "reading" && (
        <Button type="button" size="icon" variant="secondary" className="absolute right-3 bottom-3 size-11 rounded-full"
          aria-pressed={torch} aria-label="Lanterna"
          onClick={async () => {
            await track.current?.applyConstraints({ advanced: [{ torch: !torch } as MediaTrackConstraintSet] });
            setTorch(!torch);
          }}>
          <FlashlightIcon />
        </Button>
      )}
    </div>
  );
}
