"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { GROUPS, VIEWS, groupOf, viewFromPath, type GroupId, type ViewId } from "@/lib/nav";
import { monthLabel } from "@/lib/month";
import { NewTxModal } from "@/components/tx/NewTxModal";
import { SaveErrorBar, TxDetail } from "@/components/tx/TxDetail";
import { BillSheet } from "@/components/debts/BillSheet";
import { CardSheet } from "@/components/debts/CardSheet";
import { LoanSheet } from "@/components/debts/LoanSheet";
import { useData } from "@/components/data/DataContext";
import { HelpSheet } from "@/components/help/HelpSheet";
import { SourcesSheet } from "@/components/auto/SourcesSheet";
import { DetectedSheet } from "@/components/auto/DetectedSheet";
import { Tour } from "@/components/help/Tour";
import { LoanPaySheet } from "@/components/debts/LoanPaySheet";
import { CardPaySheet } from "@/components/debts/CardPaySheet";
import { StatementSheet } from "@/components/debts/StatementSheet";
import { AlertsPanel } from "@/components/alerts/AlertsPanel";
import { useAlerts } from "@/components/alerts/useAlerts";
import { NewMonthModal, laterToday } from "@/components/month/NewMonthModal";
import { NetBanner, SessionExpiredModal } from "@/components/month/SystemStatus";
import { currentMonth, todayAR } from "@/lib/month";
import { useObligations } from "@/components/debts/obligations";
import { SESSION_EXPIRED_EVENT } from "@/lib/api-client";
import { ImportModal } from "@/components/import/ImportModal";
import { ProfilePanel } from "./ProfilePanel";
import { initials, useShell } from "./ShellContext";
import { enter, indicatorStyle, useIndicator, type Dir } from "./motion";
import s from "./shell.module.css";
import { Bolsi } from "@/components/bolsi/Bolsi";

const Icon = ({ name, className }: { name: string; className?: string }) => (
  <span className={`${s.icon} ${className ?? ""}`} aria-hidden>
    {name}
  </span>
);

function greeting() {
  const h = Number(new Intl.DateTimeFormat("es-AR", { hour: "numeric", hour12: false, timeZone: "America/Argentina/Buenos_Aires" }).format(new Date()));
  return h < 12 ? "Buen día" : h < 20 ? "Buenas tardes" : "Buenas noches";
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const shell = useShell();
  const { user, months, month, setMonth, isPastMonth, toast, dismissToast, setProfileOpen, openNewTx, closeNewTx, newTxOpen, detailId, setDetailId, profileOpen, updatePrefs, debtSheet, setDebtSheet, setAlertsOpen, alertsOpen } =
    shell;

  const view = viewFromPath(pathname);
  const { setHelpOpen, setTourStep } = shell;

  // App instalable: el service worker se registra siempre en producción (en desarrollo no, por la caché).
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);

  // Atajos del ícono instalado y de los avisos: /?nuevo=gasto abre el alta; /?ver=detectados, la bandeja.
  // Con &compartido=1, el service worker dejó el comprobante compartido en la caché: se sube acá.
  const { setAutoSheet } = shell;
  const { shareReceipt } = useData();
  const obligations = useObligations(currentMonth());
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (!q.get("nuevo") && !q.get("ver")) return;
    window.history.replaceState(null, "", window.location.pathname);
    if (q.get("nuevo") === "gasto") openNewTx();
    if (q.get("ver") !== "detectados") return;
    setAutoSheet("detected");
    if (q.get("compartido") !== "1" || !("caches" in window)) return;
    void (async () => {
      const cache = await caches.open("albolsillo-compartido");
      const res = await cache.match("/compartido/ultimo");
      if (!res) return;
      await cache.delete("/compartido/ultimo");
      const name = decodeURIComponent(res.headers.get("x-file-name") ?? "comprobante");
      await shareReceipt(await res.blob(), name);
    })().catch(() => {});
  }, [openNewTx, setAutoSheet, shareReceipt]);

  // Recién terminada la configuración inicial: arranca el recorrido guiado en Inicio.
  useEffect(() => {
    if (pathname !== "/" || user.tour_done_at || !user.onboarded_at) return;
    let start = false;
    try {
      start = sessionStorage.getItem("ab-start-tour") === "1";
      sessionStorage.removeItem("ab-start-tour");
    } catch {}
    if (!start) return;
    const t = setTimeout(() => setTourStep(0), 900);
    return () => clearTimeout(t);
  }, [pathname, user.tour_done_at, user.onboarded_at, setTourStep]);
  const closeDebtSheet = useCallback(() => setDebtSheet(null), [setDebtSheet]);
  const alerts = useAlerts();
  const { setSessionExpired } = shell;
  useEffect(() => {
    const onExpired = () => setSessionExpired(true);
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, [setSessionExpired]);

  // "Nuevo mes": la primera vez que se entra en un mes nuevo (no para cuentas recién creadas).
  const [newMonthOpen, setNewMonthOpen] = useState(false);
  const thisMonth = currentMonth();
  useEffect(() => {
    if (!user.onboarded_at) return;
    if (!user.last_month_opened) {
      updatePrefs({ last_month_opened: thisMonth });
      return;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (user.last_month_opened < thisMonth && !laterToday()) setNewMonthOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.onboarded_at, user.last_month_opened, thisMonth]);
  const group = groupOf(view);
  // Última vista visitada de cada sección, para volver ahí al cambiar de sección.
  const [lastIn, setLastIn] = useState<Partial<Record<GroupId, ViewId>>>({});
  if (lastIn[group.id] !== view) setLastIn({ ...lastIn, [group.id]: view });

  const hrefOfGroup = (gid: GroupId) => {
    const g = GROUPS.find((x) => x.id === gid)!;
    const last = lastIn[gid];
    return VIEWS[last && g.views.includes(last) ? last : g.views[0]].href;
  };

  // La pestaña se marca apenas la tocás, sin esperar a que cargue la vista.
  const [pending, setPending] = useState<ViewId | null>(null);
  const [seenView, setSeenView] = useState(view);
  if (seenView !== view) {
    setSeenView(view);
    setPending(null);
  }
  const active = pending ?? view;
  const activeGroup = groupOf(active);
  const dir = useRef<Dir>({ x: 0, y: 1 });
  const go = (to: ViewId) => {
    if (to === view) return;
    const g = groupOf(view);
    // Pestaña de la misma sección: entra desde el costado; otra sección: desde abajo.
    dir.current = g.views.includes(to) ? { x: Math.sign(g.views.indexOf(to) - g.views.indexOf(view)), y: 0 } : { x: 0, y: 1 };
    setPending(to);
  };
  const [subRef, subBox] = useIndicator<HTMLElement>(active, activeGroup.id);
  const [sideRef, sideBox] = useIndicator<HTMLElement>(activeGroup.id);

  // Al cambiar de vista: arriba de todo y entrada con dirección. Al cambiar de mes, se desliza.
  const scrollRef = useRef<HTMLDivElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const shown = useRef({ view, month });
  useEffect(() => {
    const prev = shown.current;
    shown.current = { view, month };
    if (prev.view !== view) {
      scrollRef.current?.scrollTo({ top: 0 });
      enter(pageRef.current, dir.current);
      dir.current = { x: 0, y: 1 };
    } else if (prev.month !== month) {
      enter(pageRef.current, { x: month > prev.month ? 1 : -1, y: 0 });
    }
  }, [view, month]);

  const mIdx = months.indexOf(month);
  const toggleTheme = () => updatePrefs({ theme: user.theme === "dark" ? "light" : "dark" });

  // Atajos: 1 a 4 cambian de sección, N abre Nuevo movimiento, T cambia el tema, Esc cierra paneles.
  const keyRef = useRef<(e: KeyboardEvent) => void>(undefined);
  const onShortcut = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      setAlertsOpen(false);
      closeNewTx();
      setDetailId(null);
      return setProfileOpen(false);
    }
    // Con un panel abierto o durante el onboarding no hay atajos.
    if (pathname === "/bienvenida" || newTxOpen || detailId || profileOpen || alertsOpen || newMonthOpen || document.querySelector('[aria-modal="true"]')) return;
    const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase() ?? "";
    if (["input", "textarea", "select"].includes(tag) || e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === "n" && !isPastMonth) {
      e.preventDefault();
      openNewTx();
    } else if (k === "t") toggleTheme();
    else {
      const i = Number.parseInt(e.key, 10);
      if (i >= 1 && i <= GROUPS.length) router.push(hrefOfGroup(GROUPS[i - 1].id));
    }
  };
  useEffect(() => {
    keyRef.current = onShortcut;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keyRef.current?.(e);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Sin onboarding (ni salteado), la app arranca por ahí.
  const isOnboarding = pathname === "/bienvenida";
  useEffect(() => {
    if (!user.onboarded_at && !isOnboarding) router.replace("/bienvenida");
  }, [user.onboarded_at, isOnboarding, router]);

  const toast$ = toast && (
    <div key={toast.id} className={s.toast} role="status">
      <Bolsi pose={toast.pose} />
      {toast.message}
      {toast.action && (
        <button
          className={s.toastAction}
          onClick={() => {
            const fn = toast.action!.fn;
            dismissToast();
            fn();
          }}
        >
          {toast.action.label}
        </button>
      )}
    </div>
  );

  // El onboarding va a pantalla completa, sin barra lateral ni encabezado.
  if (isOnboarding) {
    return (
      <>
        {children}
        {toast$}
      </>
    );
  }
  if (!user.onboarded_at) return null;

  const firstName = user.name.split(" ")[0] || "hola";
  const ini = initials(user);
  // Pagos: vencidos o que vencen en los próximos 7 días, sin pagar.
  const today = Number(todayAR().slice(8));
  const urgent = obligations.filter((o) => !o.paid && o.day - today <= 7).length;
  const newTxTitle = isPastMonth ? "En un mes pasado no se puede cargar nada" : "Nuevo movimiento (N)";

  return (
    <div className={s.frame}>
      <aside className={s.sidebar} aria-label="Secciones" ref={sideRef}>
        <span className={s.sideInd} style={indicatorStyle(sideBox)} aria-hidden />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/isotipo.svg" alt="Albolsillo" className={s.isotipo} />
        <nav style={{ display: "contents" }}>
          {GROUPS.map((g, i) => (
            <Link
              key={g.id}
              href={hrefOfGroup(g.id)}
              className={s.sideItem}
              aria-current={g.id === activeGroup.id ? "page" : undefined}
              title={`${g.label} (${i + 1})`}
              onClick={() => go(viewFromPath(hrefOfGroup(g.id)))}
            >
              <span className={`${s.icon} ${s.sideIcon}`} data-ind={g.id} aria-hidden>
                {g.icon}
              </span>
              <span className={s.sideLabel}>{g.short}</span>
              {g.views.includes("plan") && urgent > 0 && (
                <span className={s.navBadge} aria-label={`${urgent} pagos por vencer`}>
                  {urgent}
                </span>
              )}
            </Link>
          ))}
        </nav>
        <div className={s.spacer} />
        <Link href="/bienvenida" className={`${s.sideTool} ${s.icon}`} title="Configurar ingresos y deudas" style={{ display: "grid", placeItems: "center" }}>
          tune
        </Link>
        <button className={`${s.sideTool} ${s.icon}`} title={`${user.theme === "dark" ? "Tema claro" : "Tema oscuro"} (T)`} onClick={toggleTheme}>
          {user.theme === "dark" ? "light_mode" : "dark_mode"}
        </button>
        <button className={s.avatarBtn} title={`Perfil y configuración · ${user.email}`} onClick={() => setProfileOpen(true)}>
          {ini}
        </button>
      </aside>

      <main className={s.main}>
        <header className={s.header}>
          {active === "dash" ? (
            <div className={s.greet} title={user.email}>
              <span className={s.ring}>
                <span className={s.ringInner}>{ini[0]}</span>
              </span>
              <span className={s.greetText}>
                <span className={s.greetHello}>{greeting()}</span>
                <span className={s.greetName}>{firstName}</span>
              </span>
            </div>
          ) : (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/isotipo.svg" alt="Albolsillo" className={s.mobLogo} />
              <h1 className={s.title}>{VIEWS[active].label}</h1>
            </>
          )}

          <div className={s.monthPicker}>
            <button className={`${s.monthArrow} ${s.icon}`} title="Mes anterior" disabled={mIdx <= 0} onClick={() => setMonth(months[mIdx - 1])}>
              chevron_left
            </button>
            <span className={s.monthLabel}>
              <Icon name="calendar_today" />
              <span className={s.full}>{monthLabel(month)}</span>
              <span className={s.short}>{monthLabel(month, true)}</span>
            </span>
            <button
              className={`${s.monthArrow} ${s.icon}`}
              title="Mes siguiente"
              disabled={mIdx >= months.length - 1}
              onClick={() => setMonth(months[mIdx + 1])}
            >
              chevron_right
            </button>
          </div>

          <div className={s.spacer} />

          <div className={`${s.segmented} ${s.full}`} role="group" aria-label="Mostrar montos en">
            {(["ARS", "USD"] as const).map((c) => (
              <button key={c} className={s.segBtn} aria-pressed={user.display_currency === c} onClick={() => updatePrefs({ display_currency: c })}>
                {c}
              </button>
            ))}
          </div>

          <button className={`${s.roundBtn} ${s.icon}`} data-tour="help" title="Ayuda" aria-label="Ayuda" onClick={() => setHelpOpen(true)}>
            help
          </button>

          <button className={`${s.roundBtn} ${s.icon}`} data-tour="alerts" title="Alertas" aria-label={`Alertas (${alerts.length})`} onClick={() => setAlertsOpen(true)}>
            notifications
            {alerts.length > 0 && <span className={s.badge}>{alerts.length}</span>}
          </button>

          <button className={`${s.avatarBtn} ${s.mobAvatar}`} title="Perfil y configuración" onClick={() => setProfileOpen(true)}>
            {ini}
          </button>
        </header>

        <NetBanner />
        <div className={s.scroll} ref={scrollRef}>
          <div className={s.content}>
            {activeGroup.views.length > 1 && (
              <nav key={activeGroup.id} ref={subRef} className={s.subnav} aria-label={activeGroup.label}>
                <span className={s.pillInd} style={indicatorStyle(subBox)} aria-hidden />
                {activeGroup.views.map((v) => (
                  <Link key={v} href={VIEWS[v].href} className={s.pill} data-ind={v} aria-current={v === active ? "page" : undefined} onClick={() => go(v)}>
                    <span className={s.pillIn}>
                      <Icon name={VIEWS[v].icon} />
                      {VIEWS[v].label}
                    </span>
                  </Link>
                ))}
              </nav>
            )}
            <div className={s.page} ref={pageRef}>
              {children}
            </div>
          </div>
        </div>
      </main>

      <button className={`${s.fab} ${s.icon}`} data-tour="add" title={newTxTitle} aria-label="Nuevo movimiento" disabled={isPastMonth} onClick={openNewTx}>
        add
      </button>

      <nav className={s.bottomNav} aria-label="Secciones">
        {[GROUPS[0], GROUPS[1], null, GROUPS[2], GROUPS[3]].map((g) =>
          g ? (
            <Link key={g.id} href={hrefOfGroup(g.id)} className={s.bottomItem} aria-current={g.id === activeGroup.id ? "page" : undefined} onClick={() => go(viewFromPath(hrefOfGroup(g.id)))}>
              <Icon name={g.icon} className={s.bottomIcon} />
              <span>{g.short}</span>
              {g.views.includes("plan") && urgent > 0 && (
                <span className={s.navBadge} aria-label={`${urgent} pagos por vencer`}>
                  {urgent}
                </span>
              )}
            </Link>
          ) : (
            <button key="add" className={s.addBtn} data-tour="add" aria-label="Nuevo movimiento" title={newTxTitle} disabled={isPastMonth} onClick={openNewTx}>
              <Icon name="add" className={s.addIcon} />
            </button>
          ),
        )}
      </nav>

      {toast$}

      <ProfilePanel />
      <AlertsPanel />
      {newMonthOpen && <NewMonthModal onClose={() => setNewMonthOpen(false)} />}
      <ImportModal />
      <SessionExpiredModal />
      <NewTxModal />
      <TxDetail />
      <SaveErrorBar />
      {debtSheet?.kind === "card" && <CardSheet id={debtSheet.id} onClose={closeDebtSheet} />}
      {debtSheet?.kind === "bill" && <BillSheet id={debtSheet.id} onClose={closeDebtSheet} />}
      {shell.helpOpen && <HelpSheet />}
      {(shell.autoSheet === "sources" || shell.autoSheet === "forward" || shell.autoSheet === "waiting") && <SourcesSheet />}
      {shell.autoSheet === "detected" && <DetectedSheet />}
      <Tour />
      {debtSheet?.kind === "loan" && <LoanSheet id={debtSheet.id} onClose={closeDebtSheet} />}
      {debtSheet?.kind === "loanpay" && debtSheet.id && <LoanPaySheet id={debtSheet.id} onClose={closeDebtSheet} />}
      {debtSheet?.kind === "cardpay" && debtSheet.id && <CardPaySheet id={debtSheet.id} onClose={closeDebtSheet} />}
      {debtSheet?.kind === "stmt" && debtSheet.id && <StatementSheet id={debtSheet.id} onClose={closeDebtSheet} />}
    </div>
  );
}
