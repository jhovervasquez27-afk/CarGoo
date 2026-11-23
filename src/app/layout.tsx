import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/ui/Navbar";
import { AuthProvider } from "@/context/AuthContext";
import { QuoteProvider } from "@/context/QuoteContext";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "CarGoo | Tu carga, nuestro destino en Huamanga",
  description: "Plataforma web de transporte de bienes, fletes y mudanzas en Huamanga, Ayacucho, Perú.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="es"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-slate-50 text-slate-900">
        <AuthProvider>
          <QuoteProvider>
            <Navbar />
            <main className="flex-1">{children}</main>
            <footer className="border-t border-slate-200 py-8 bg-white text-center text-xs text-slate-500">
              <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <span className="font-black text-[#0F2449]">CARGOO</span>
                  <span>— Huamanga, Ayacucho</span>
                </div>
                <p>© 2026 CarGoo. Release 1 (Entorno Local) • Todos los derechos reservados.</p>
                <div className="flex gap-4 text-slate-400">
                  <span>San Juan Bautista</span>
                  <span>•</span>
                  <span>Carmen Alto</span>
                  <span>•</span>
                  <span>Jesús Nazareno</span>
                </div>
              </div>
            </footer>
          </QuoteProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
