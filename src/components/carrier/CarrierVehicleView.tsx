"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import CarrierMultiVehicleManager from "@/components/carrier/CarrierMultiVehicleManager";
import ProfileEditorForm from "@/components/profile/ProfileEditorForm";
import RoleProfileBar from "@/components/ui/RoleProfileBar";
import CarrierAvailabilityToggle from "@/components/carrier/CarrierAvailabilityToggle";
import { Loader2, ClipboardList, Truck, UserCog } from "lucide-react";

export default function CarrierVehicleView() {
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();
  const [activeTab, setActiveTab] = useState<"vehicles" | "profile">("vehicles");

  useEffect(() => {
    if (!authLoading) {
      if (!user) {
        router.replace("/login?redirect=/panel/transportista/vehiculo");
      } else if (user.role !== "transportista") {
        router.replace("/panel/cliente");
      }
    }
  }, [authLoading, user, router]);

  if (authLoading) {
    return (
      <div className="max-w-[1200px] mx-auto px-6 py-24 text-center">
        <Loader2 className="w-7 h-7 animate-spin text-[#171717] mx-auto mb-3" />
        <p className="text-[16px] text-zinc-500">Cargando...</p>
      </div>
    );
  }

  if (!user || user.role !== "transportista") {
    return null;
  }

  return (
    <RoleProfileBar
      user={user}
      headerActions={<CarrierAvailabilityToggle />}
      tabs={[
        {
          id: "requests",
          label: "Solicitudes",
          icon: <ClipboardList className="w-5 h-5" />,
          href: "/carrier/requests",
          active: false,
        },
        {
          id: "vehicles",
          label: "Mis vehículos",
          icon: <Truck className="w-5 h-5" />,
          active: activeTab === "vehicles",
          onClick: () => setActiveTab("vehicles"),
        },
        {
          id: "profile",
          label: "Editar perfil",
          icon: <UserCog className="w-5 h-5" />,
          active: activeTab === "profile",
          onClick: () => setActiveTab("profile"),
        },
      ]}
    >
      <div className="max-w-[1360px] mx-auto px-5 sm:px-8 lg:px-10 py-8 sm:py-10 animate-fade-up">
        {activeTab === "profile" ? (
          <ProfileEditorForm />
        ) : (
          <CarrierMultiVehicleManager />
        )}
      </div>
    </RoleProfileBar>
  );
}
