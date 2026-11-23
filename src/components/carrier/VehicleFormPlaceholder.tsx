"use client";

// HU-02: Componente base para Perfil y Datos del Vehículo
export default function VehicleFormPlaceholder() {
  return (
    <div className="rounded-xl border border-zinc-200 p-6 bg-white shadow-sm max-w-lg w-full">
      <h2 className="text-xl font-bold text-zinc-900 mb-2">Registro de Vehículo</h2>
      <p className="text-sm text-zinc-500 mb-4">
        Asocia tu vehículo a tu perfil de transportista (tipo, placa y licencia).
      </p>

      <div className="bg-zinc-50 border border-dashed border-zinc-300 rounded-lg p-4 text-center text-xs text-zinc-500">
        [HU-02: Formulario de Transportista y Vehículo - Pendiente de implementación]
      </div>
    </div>
  );
}
