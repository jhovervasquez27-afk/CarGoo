"use client";

// HU-05: Componente base para Cotización Automática
export default function QuoteSummaryPlaceholder() {
  return (
    <div className="rounded-xl border border-zinc-200 p-6 bg-white shadow-sm w-full">
      <h2 className="text-xl font-bold text-zinc-900 mb-2">3. Cotización del Servicio</h2>
      <p className="text-sm text-zinc-500 mb-4">
        Cálculo inmediato de tarifa y desglose: 15% depósito y 85% pago en efectivo.
      </p>

      <div className="bg-zinc-50 border border-dashed border-zinc-300 rounded-lg p-4 text-center text-xs text-zinc-500">
        [HU-05: Algoritmo de cotización y desglose - Pendiente de implementación]
      </div>
    </div>
  );
}
