"use client";

import { CardsCarousel } from "./CardsCarousel";
import { FirstSteps, useFirstSteps } from "./FirstSteps";
import { FxCard } from "./FxCard";
import { DetectedBanner } from "@/components/auto/DetectedBanner";
import { Hero } from "./Hero";
import { SalaryBanner } from "./SalaryBanner";
import { RecurringBanner } from "./RecurringBanner";
import { DistPanel } from "./Numbers";
import { BolsiNoticed, KpiCards, LatestPanel, PayList, TightBanner } from "./Insights";
import h from "./dashboard.module.css";

/** Inicio: "Primeros pasos" hasta completar 3 de 5; después, el resumen del mes. */
export function Home() {
  const { done } = useFirstSteps();
  return done < 3 ? (
    <div className={h.wrap}>
      <SalaryBanner />
      <RecurringBanner />
      <FirstSteps />
    </div>
  ) : (
    <Dashboard />
  );
}

/** Orden del handoff v16 (con la revisión de diseño): Hero → Tu situación → Bolsi notó → no alcanza → Mis tarjetas + Dólar | Qué tenés que pagar → En qué gastaste | Últimos movimientos. */
function Dashboard() {
  return (
    <div className={h.wrap}>
      <DetectedBanner />
      <SalaryBanner />
      <RecurringBanner />
      <Hero />
      <KpiCards />
      <BolsiNoticed />
      <TightBanner />
      {/* Mis tarjetas con el dólar debajo (sin hueco); los vencimientos, al lado y con más peso. */}
      <div className={h.row2}>
        <div className={h.stack}>
          <CardsCarousel />
          <FxCard />
        </div>
        <PayList />
      </div>
      <div className={h.rowAuto}>
        <DistPanel />
        <LatestPanel />
      </div>
    </div>
  );
}
