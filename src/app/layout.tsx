import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Figtree } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const figtree = Figtree({ variable: "--font-figtree", subsets: ["latin"] });
const bricolage = Bricolage_Grotesque({ variable: "--font-bricolage", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "homager", template: "%s · homager" },
  description: "O estoque da casa e a lista de compras que se escreve sozinha.",
  applicationName: "homager",
  appleWebApp: { capable: true, title: "homager", statusBarStyle: "black-translucent" },
  icons: { apple: "/icon-180.png", icon: "/icon-192.png" },
  robots: { index: false },
};

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: "#004254",
  colorScheme: "dark",
};

// O navegador pode oferecer a instalação antes de a página ficar interativa; guarda o convite até lá.
const CAPTURE_INSTALL = `addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__install=e;dispatchEvent(new Event("installready"))})`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`dark ${figtree.variable} ${bricolage.variable} antialiased`}>
      <body className="min-h-dvh">
        <script dangerouslySetInnerHTML={{ __html: CAPTURE_INSTALL }} />
        {children}
        {/* No app instalado no iPhone a página passa por baixo da barra do sistema; esta faixa mantém o relógio legível. */}
        <div aria-hidden="true" className="fixed inset-x-0 top-0 z-30 h-[env(safe-area-inset-top)] bg-band" />
        <Toaster position="top-center" mobileOffset={{ top: "calc(1rem + env(safe-area-inset-top))" }} />
      </body>
    </html>
  );
}
