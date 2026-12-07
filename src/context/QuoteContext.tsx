"use client";

// Contexto para el flujo multi-paso de cotización
import React, { createContext, useContext, useState, ReactNode } from "react";
import { VehicleCategory } from "@/types/vehicle";
import { LoadType } from "@/types/cargo";
import { GeoPoint } from "@/types/map";
import { QuoteBreakdown } from "@/types/quote";

export interface QuoteDraftState {
  // Carga
  vehicleCategory: VehicleCategory;
  loadType: LoadType;
  description: string;
  needHelpers: boolean;
  helpersCount: number;
  packageCount: number | null;
  approxWeightKg: number | null;
  cargoPhotoPath: string | null;
  isCargoConfigured: boolean;

  // Visibilidad y tiempo de espera para aceptación
  allowedCarrierIds: string[] | null;
  waitMinutes: number;

  // Ruta
  origin: GeoPoint | null;
  destination: GeoPoint | null;
  distanceKm: number;
  durationMinutes: number;
  routeCoordinates: [number, number][];
  scheduledDate: string;
  scheduledTime: string;
  isRouteConfigured: boolean;

  // Cotización
  quote: QuoteBreakdown | null;

  // Control de flujo multi-paso (1: Carga, 2: Ruta/Direcciones, 3: Cotización)
  currentStep: number;
}

interface QuoteContextValue {
  draft: QuoteDraftState;
  updateDraft: (updates: Partial<QuoteDraftState>) => void;
  resetDraft: () => void;
  setStep: (step: number) => void;
}

const defaultState: QuoteDraftState = {
  vehicleCategory: "camioneta",
  loadType: "muebles",
  description: "",
  needHelpers: false,
  helpersCount: 0,
  packageCount: null,
  approxWeightKg: null,
  cargoPhotoPath: null,
  isCargoConfigured: false,
  allowedCarrierIds: null,
  waitMinutes: 30,
  origin: null,
  destination: null,
  distanceKm: 0,
  durationMinutes: 0,
  routeCoordinates: [],
  scheduledDate: "",
  scheduledTime: "",
  isRouteConfigured: false,
  quote: null,
  currentStep: 1,
};

const QuoteContext = createContext<QuoteContextValue | undefined>(undefined);

export function QuoteProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState<QuoteDraftState>(defaultState);

  const updateDraft = (updates: Partial<QuoteDraftState>) => {
    setDraft((prev) => ({ ...prev, ...updates }));
  };

  const resetDraft = () => {
    setDraft(defaultState);
  };

  const setStep = (step: number) => {
    setDraft((prev) => ({ ...prev, currentStep: step }));
  };

  return (
    <QuoteContext.Provider value={{ draft, updateDraft, resetDraft, setStep }}>
      {children}
    </QuoteContext.Provider>
  );
}

export function useQuote() {
  const context = useContext(QuoteContext);
  if (!context) {
    throw new Error("useQuote debe utilizarse dentro de un QuoteProvider");
  }
  return context;
}
