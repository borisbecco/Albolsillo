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

/** Orden del handoff v16: Hero → Tu situación → Bolsi notó → no alcanza → Mis tarjetas | Dólar + Qué tenés que pagar → En qué gastaste | Últimos movimientos. */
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
      <div className={h.row2}>
        <CardsCarousel />
        <div className={h.stack}>
          <FxCard />
          <PayList />
        </div>
      </div>
      <div className={h.rowAuto}>
        <DistPanel />
        <LatestPanel />
      </div>
    </div>
  );
}
