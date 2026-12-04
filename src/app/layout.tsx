import type { Metadata } from "next";
import "./globals.css";
import AppChrome from "@/components/ui/AppChrome";
import { AuthProvider } from "@/context/AuthContext";
import { QuoteProvider } from "@/context/QuoteContext";

export const metadata: Metadata = {
  title: "CarGoo® | Tu carga, nuestro destino",
  description: "Transporte de bienes, fletes y mudanzas en Huamanga, Ayacucho.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-white text-[#000d10]">
        <AuthProvider>
          <QuoteProvider>
            <AppChrome>{children}</AppChrome>
          </QuoteProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
