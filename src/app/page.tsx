import Link from "next/link";
import {
  Truck,
  Package,
  Calculator,
  MapPin,
  ShieldCheck,
  Clock,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";
import { VEHICLE_CONFIGS } from "@/lib/constants/vehicles";

export default function HomePage() {
  // Modalidades exactamente según el boceto de diseño (Pantalla 2)
  const sampleVehicles = [
    {
      ...VEHICLE_CONFIGS.moto,
      badge: "Cargas Rápidas",
      icon: "🛵",
    },
    {
      ...VEHICLE_CONFIGS.auto,
      badge: "Urbano Ligero",
      icon: "🚗",
    },
    {
      ...VEHICLE_CONFIGS.camioneta,
      badge: "Más Solicitado",
      icon: "🛻",
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Hero Section adaptado de la Pantalla 1 del boceto */}
      <section className="relative overflow-hidden bg-gradient-to-b from-white via-white to-slate-50 border-b border-slate-200 pt-8 pb-16 lg:pt-14 lg:pb-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Columna Izquierda: Información y Acciones */}
            <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
              {/* Badge de ubicación */}
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-orange-50 border border-orange-200 text-orange-800 text-xs font-bold">
                <MapPin className="w-4 h-4 text-orange-500" />
                <span>Disponible en toda Huamanga y distritos</span>
              </div>

              {/* Titular y Slogan */}
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black text-[#0F2449] tracking-tight leading-[1.1]">
                Tu carga, <br className="hidden sm:inline" />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 via-blue-700 to-indigo-800">
                  nuestro destino
                </span>
              </h1>

              <p className="text-base sm:text-lg text-slate-600 max-w-xl mx-auto lg:mx-0 leading-relaxed">
                Cotiza al instante tu flete o mudanza local en Huamanga. Conectamos tus bienes
                con transportistas de confianza mediante cálculo transparente de ruta y tarifa.
              </p>

              {/* Botones de acción principales (Mobile-friendly y Desktop) */}
              <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3.5 pt-2">
                <Link
                  href="/quote"
                  className="w-full sm:w-auto px-7 py-3.5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white font-bold text-base flex items-center justify-center gap-2 shadow-lg shadow-orange-500/25 transition active:scale-[0.99]"
                >
                  <Calculator className="w-5 h-5" />
                  <span>Cotizar mi traslado</span>
                </Link>

                <Link
                  href="/register"
                  className="w-full sm:w-auto px-7 py-3.5 rounded-xl border-2 border-[#0F2449] text-[#0F2449] hover:bg-[#0F2449] hover:text-white font-bold text-base flex items-center justify-center gap-2 transition"
                >
                  <Truck className="w-5 h-5" />
                  <span>Soy transportista</span>
                </Link>
              </div>

              {/* Beneficios directos */}
              <div className="grid grid-cols-3 gap-3 pt-6 border-t border-slate-200/80 text-left">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-bold text-slate-800">Tarifa fija</p>
                    <p className="text-[11px] text-slate-500">Sin sorpresas</p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-bold text-slate-800">Placas validadas</p>
                    <p className="text-[11px] text-slate-500">Seguridad total</p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <Clock className="w-4 h-4 text-orange-500 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-bold text-slate-800">Al instante</p>
                    <p className="text-[11px] text-slate-500">Cotización web</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Columna Derecha: Boceto interactivo de "¿Qué necesitas transportar?" */}
            <div className="lg:col-span-5">
              <div className="bg-white rounded-3xl border border-slate-200 shadow-xl shadow-slate-200/50 p-6 sm:p-7">
                <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                  <div>
                    <h2 className="text-base font-extrabold text-[#0F2449]">
                      ¿Qué necesitas transportar?
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Modalidades referenciales del diseño (sujetas a HU-05)
                    </p>
                  </div>
                  <span className="p-2 rounded-xl bg-blue-50 text-blue-700">
                    <Truck className="w-5 h-5" />
                  </span>
                </div>

                {/* Tarjetas de vehículos (adaptadas de Pantalla 2 del boceto) */}
                <div className="mt-4 space-y-3">
                  {sampleVehicles.map((vehicle) => (
                    <Link
                      key={vehicle.id}
                      href="/quote"
                      className="group flex items-center justify-between p-3.5 rounded-2xl border border-slate-200 hover:border-blue-500 hover:bg-blue-50/30 transition-all cursor-pointer"
                    >
                      <div className="flex items-center gap-3.5">
                        <span className="text-2xl p-2 rounded-xl bg-slate-100 group-hover:bg-white group-hover:shadow-sm transition">
                          {vehicle.icon}
                        </span>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-sm font-bold text-slate-900 group-hover:text-blue-600 transition">
                              {vehicle.name}
                            </h3>
                          </div>
                          <p className="text-xs text-slate-500 line-clamp-1">
                            {vehicle.description}
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0 pl-3">
                        <span className="text-xs font-bold text-orange-600 block">
                          Desde S/ {vehicle.baseFare}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          +S/ {vehicle.costPerKm}/km
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 text-center">
                  <Link
                    href="/quote"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:text-blue-700 group"
                  >
                    <span>Configurar mi carga y ayudantes</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Sección informativa del Release 1 */}
      <section className="py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <span className="text-xs font-black text-blue-600 tracking-wider uppercase">
            Plataforma 100% Web y Responsive
          </span>
          <h2 className="text-2xl sm:text-3xl font-black text-[#0F2449] mt-2">
            Diseñada para la topografía y necesidades de Huamanga
          </h2>
          <p className="text-sm text-slate-500 mt-2">
            Sin descargas obligatorias de apps. Accede desde tu celular o computadora.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <div className="w-10 h-10 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center font-bold mb-4">
              <Package className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-base text-slate-900">1. Define tu Carga</h3>
            <p className="text-xs text-slate-600 mt-2 leading-relaxed">
              Elige entre moto, auto, camioneta o camión, detalla si trasladas muebles, cajas o mudanza completa y solicita ayudantes de carga.
            </p>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center font-bold mb-4">
              <MapPin className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-base text-slate-900">2. Marca la Ruta en Huamanga</h3>
            <p className="text-xs text-slate-600 mt-2 leading-relaxed">
              Ubica origen y destino en el mapa de Mapbox. El sistema calcula la distancia exacta en kilómetros y verifica que esté dentro de cobertura.
            </p>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center font-bold mb-4">
              <Calculator className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-base text-slate-900">3. Cotización Transparente</h3>
            <p className="text-xs text-slate-600 mt-2 leading-relaxed">
              Recibe de forma inmediata el valor del flete desglosado: 15% como garantía del servicio y 85% a pagar en efectivo al transportista.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
