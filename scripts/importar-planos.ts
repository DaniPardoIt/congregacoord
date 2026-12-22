/**
 * Importa los planos (PDF/JPG/PNG) de data/territorios/<letra>/ a la base de datos.
 *
 *   npm run planos:importar                    → solo los territorios que aún no tienen plano
 *   npm run planos:importar -- --sobrescribir  → reemplaza también los que ya tienen
 *   npm run planos:importar -- --carpeta=ruta  → otra carpeta (por defecto data/territorios)
 *   npm run planos:importar -- --org=1         → congregación (obligatorio si hay más de una)
 *
 * El código del territorio se saca del nombre del archivo: "A4b.pdf" → A4B, "I 7 .pdf" → I7,
 * "NUEVO D9.pdf" → D9, "D4 pdf.jpg" → D4. Los archivos que no encajan con ningún código se listan al final.
 */
import "dotenv/config";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { basename, extname, join, relative } from "node:path";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "../src/db/schema";
import { MAX_ARCHIVO, detectarTipo, limpiarNombreArchivo } from "../src/lib/archivos";

const EXTENSIONES = new Set([".pdf", ".jpg", ".jpeg", ".png"]);

function arg(nombre: string): string | undefined {
  return process.argv.find((a) => a.startsWith(`--${nombre}=`))?.split("=").slice(1).join("=");
}

function archivos(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return archivos(p);
    return EXTENSIONES.has(extname(n).toLowerCase()) ? [p] : [];
  });
}

/** "NUEVO D9.pdf" → "D9"; "I 7 .pdf" → "I7"; "D4 pdf.jpg" → "D4"; "A4b.pdf" → "A4B". */
function codigoDeArchivo(ruta: string): string {
  return basename(ruta, extname(ruta))
    .toUpperCase()
    .replace(/^NUEVO\s+/, "")
    .replace(/\s+PDF$/, "")
    .replace(/\s+/g, "");
}

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Falta DATABASE_URL (copia .env.example a .env)");
  const carpeta = arg("carpeta") ?? join(process.cwd(), "data", "territorios");
  const sobrescribir = process.argv.includes("--sobrescribir");
  const cliente = postgres(url, { max: 1 });
  const db = drizzle(cliente, { schema });

  const orgs = await db.select({ id: schema.congregaciones.id, nombre: schema.congregaciones.nombre }).from(schema.congregaciones);
  const orgArg = arg("org");
  const org = orgArg ? orgs.find((o) => o.id === Number(orgArg)) : orgs.length === 1 ? orgs[0] : undefined;
  if (!org) {
    console.error(orgs.length === 0 ? "No hay congregaciones: ejecuta antes npm run db:setup" : `Indica la congregación con --org=<id>: ${orgs.map((o) => `${o.id} (${o.nombre})`).join(", ")}`);
    await cliente.end();
    process.exit(1);
  }

  const territorios = await db
    .select({ id: schema.territorios.id, codigo: schema.territorios.codigo, tiene: schema.territorioArchivos.territorioId })
    .from(schema.territorios)
    .leftJoin(schema.territorioArchivos, eq(schema.territorioArchivos.territorioId, schema.territorios.id))
    .where(and(eq(schema.territorios.congregacionId, org.id)));
  const porCodigo = new Map(territorios.map((t) => [t.codigo.toUpperCase(), t]));

  let importados = 0, saltados = 0;
  const sinTerritorio: string[] = [];
  const problemas: string[] = [];
  const usados = new Map<string, string>();

  for (const ruta of archivos(carpeta).sort()) {
    const rel = relative(carpeta, ruta);
    const codigo = codigoDeArchivo(ruta);
    const t = porCodigo.get(codigo);
    if (!t) { sinTerritorio.push(rel); continue; }
    if (usados.has(codigo)) { problemas.push(`${rel}: ${codigo} ya tiene ${usados.get(codigo)}, se ignora`); continue; }
    usados.set(codigo, rel);
    if (t.tiene && !sobrescribir) { saltados++; continue; }
    const datos = readFileSync(ruta);
    const tipo = detectarTipo(datos);
    if (!tipo) { problemas.push(`${rel}: no es un PDF, JPG ni PNG válido`); continue; }
    if (datos.length > MAX_ARCHIVO) problemas.push(`${rel}: pesa más de 4 MB (se importa, pero no se podría volver a subir desde la web)`);
    const valores = { nombreArchivo: limpiarNombreArchivo(basename(ruta)), tipo, tamano: datos.length, datos };
    await db
      .insert(schema.territorioArchivos)
      .values({ territorioId: t.id, ...valores })
      .onConflictDoUpdate({ target: schema.territorioArchivos.territorioId, set: valores });
    importados++;
  }

  const sinPlano = territorios.filter((t) => !t.tiene && !usados.has(t.codigo.toUpperCase())).map((t) => t.codigo);
  console.log(`Congregación "${org.nombre}": ${importados} planos importados, ${saltados} ya tenían plano (usa --sobrescribir para reemplazarlos).`);
  for (const p of problemas) console.log("Aviso:", p);
  if (sinTerritorio.length) console.log(`\nArchivos sin territorio con ese código (${sinTerritorio.length}):\n  ${sinTerritorio.join("\n  ")}`);
  if (sinPlano.length) console.log(`\nTerritorios sin plano (${sinPlano.length}): ${sinPlano.sort((a, b) => a.localeCompare(b, "es", { numeric: true })).join(", ")}`);
  await cliente.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
