import { ApiError, handle } from "@/lib/http";
import { cronAuthorized } from "@/lib/cron";
import { runInbox } from "@/lib/auto/inbox";

// POST /cron/inbox: cada 5 minutos lee la casilla de reenvío y crea los gastos detectados.
// Si Gmail falla (conexión, tiempo de espera), se anota en el log y se responde 200: la próxima corrida
// (5 minutos después) lo vuelve a intentar, y el cron de Railway no figura como caído por algo pasajero.
export const POST = handle(async (req: Request) => {
  if (!cronAuthorized(req)) throw new ApiError(401, "unauthorized", "No autorizado.");
  try {
    return Response.json(await runInbox());
  } catch (e) {
    console.error("[inbox] falló la lectura de la casilla", e);
    return Response.json({ ok: false, error: e instanceof Error ? e.message : "error" });
  }
});
