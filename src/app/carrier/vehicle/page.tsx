import CarrierVehicleForm from "@/components/carrier/CarrierVehicleForm";

export const metadata = {
  title: "Perfil y Datos del Vehículo | CarGoo Transportistas",
  description: "Registra tu licencia y vehículo para habilitarte como transportista en Huamanga.",
};

export default function CarrierVehiclePage() {
  return (
    <div className="min-h-[calc(100vh-10rem)] px-4 py-8 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      <CarrierVehicleForm />
    </div>
  );
}
