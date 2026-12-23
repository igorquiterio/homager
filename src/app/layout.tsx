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
  appleWebApp: { capable: true, title: "homager", statusBarStyle: "default" },
  icons: { apple: "/icon-180.png", icon: "/icon-192.png" },
  robots: { index: false },
};

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#004635" },
    { media: "(prefers-color-scheme: dark)", color: "#092d24" },
  ],
};

// O navegador pode oferecer a instalação antes de a página ficar interativa; guarda o convite até lá.
const CAPTURE_INSTALL = `addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__install=e;dispatchEvent(new Event("installready"))})`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${figtree.variable} ${bricolage.variable} antialiased`}>
      <body className="min-h-dvh">
        <script dangerouslySetInnerHTML={{ __html: CAPTURE_INSTALL }} />
        {children}
        <Toaster position="top-center" />
      </body>
    </html>
  );
}
