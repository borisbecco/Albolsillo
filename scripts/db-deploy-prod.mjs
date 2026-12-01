// Aplica las migraciones pendientes en la base de PRODUCCIÓN (PROD_DATABASE_URL del .env).
//   npm run db:deploy:prod
// Normalmente lo hace Railway en el pre-deploy; esto es para cuando quedaron sin aplicar.
import { spawnSync } from "node:child_process";

const url = process.env.PROD_DATABASE_URL;
if (!url) {
  console.error("Falta PROD_DATABASE_URL en .env");
  process.exit(1);
}
console.log(`Aplicando migraciones en ${new URL(url).host} (producción)…`);
const r = spawnSync("npx", ["prisma", "migrate", "deploy"], {
  stdio: "inherit",
  shell: true,
  env: { ...process.env, DATABASE_URL: url },
});
process.exit(r.status ?? 1);
