import QuoteClient from "@/app/quote/QuoteClient";

export const metadata = {
  title: "Mi Panel de Cliente | CarGoo®",
  description: "Cotiza nuevos traslados y revisa tu historial de cotizaciones.",
};

export default function ClientPanelPage() {
  return <QuoteClient />;
}
