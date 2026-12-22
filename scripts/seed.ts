/**
 * Carga inicial: congregación, primer administrador y los datos del S-13 (año de servicio 2026/2027).
 *
 *   npm run db:seed            → solo si la base está vacía
 *   npm run db:seed -- --reset → borra TODO y vuelve a cargar
 *
 * Fuente: data/s13-2026-filas.json (200 territorios, 12 zonas, una asignación por territorio).
 * Las fusiones de nombres siguen las decisiones de Dani del 17/12/2026 (ver ALIAS abajo).
 */
import "dotenv/config";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import bcrypt from "bcryptjs";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "../src/db/schema";
import { normalizarNombre } from "../src/lib/util";
import { normalizarSlug } from "../src/lib/slug";

type Fila = { zona: string; codigo: string; ultima: string; nombre: string; fechas: string[]; probs: string[] };

// ---------- Personas: grafías que son la misma persona → nombre canónico ----------
const ALIAS: Record<string, string[]> = {
  "Dianelys, de Echemendía": ["Dianelys, de Echemendia", "Dianelis", "Dyanelis"],
  "Mª Carmen Piqueras": ["M Carmen Piqueras", "M Carmen Piquer"],
  "Miguel Ángel González": ["Miguel Ángel Gonzalez", "Miguel Ángel Gon", "Miguel Ángel Gonz"],
  "Angelines, de Vinuesa": ["Angelines Vinuesa", "Angelines de Vinuesa", "Angelines,d vinuesa"],
  "Joaquina Martínez": ["Joaquina Mtnez.", "Joaquína Martínez"],
  "Aidé, de Loor": ["Aidé de Loor", "Aide"],
  "Abigail, de González": ["Abigail de González", "Abigail, de Glez."],
  "Chari, de Molina": ["Chari de Molina", "Chari Molina"],
  "Conchi, de Aguilar": ["Conchi de Aguilar", "Cochi de Aguilar"],
  "Dori, de Pareja": ["Dori de pareja", "Dori Pareja"],
  "Esther, de Añó": ["Ester de Año"],
  "Isabel, de Salamanca": ["Isabel d Salamanca"],
  "Michell Acevedo": ["Michel Acebedo"],
  "Winter Loor": ["Winter loor", "Winter"],
  "Francisco Moreno": ["Paco Moreno"],
  "Ángela, de Poveda": ["Ángela de Poveda", "Ángela Poveda"],
  "Rose, de Poveda": ["Rose Poveda"],
  "Rosa, de Torres": ["Rosa de Torres", "Rosa Torres"],
  "Rosa, de Escribano": ["Rosa de Escribano", "Rosa Escribano"],
  "Mª del Mar, de Serrano": ["Mari mar serrano"],
  "Anabel de Segovia": ["Anabel", "Anabel Lozano"],
  "Doris Huertas": ["Doris, de Lara"],
  "Cecilia Huertas": ["Cecilia, de Auñón"],
  "Rosi, de Vinuesa": ["Rosi barba"],
};

// ---------- Correcciones de fechas (propuestas del análisis; revisar en la app) ----------
const CORRECCIONES: Record<string, { fechas: string[]; nota: string }> = {
  J11: { fechas: ["25/09/26"], nota: "Importación: el S-13 decía inicio 25/09/25 (anterior a la última completada 15/05/26); se ha puesto 25/09/26. Revisar." },
  P5: { fechas: ["01/06/26", "24/6/26"], nota: "Importación: el S-13 decía inicio 01/08/26 y fin 24/06/26; se ha puesto inicio 01/06/26. Revisar." },
};

const NOTAS: Record<string, string> = {
  B3: "Hay que añadir nuevos portales. No dar de momento.",
  D7: "Sólo publicadores.",
  D8: "Sólo publicadores.",
};
const EN_REVISION = new Set(["B3"]);

const PUEBLOS: Record<string, string> = {
  P1: "Alborea", P2: "Abengibre", P3: "Casas Ibáñez", P4: "Cenizate", P5: "Jorquera", P6: "Fuentealbilla",
  P7: "Golosalvo", P8: "Navas de Jorquera", P9: "Madrigueras", P10: "Mahora", P11: "Villamalea",
  P12: "Motilleja", P13: "Valdeganga",
};

const NOMBRE_ZONA: Record<string, string> = { PUEBLOS: "Pueblos" };

/** Nombre de la zona con la letra de sus territorios delante: "A Imaginalia", "P Pueblos"… */
function nombreZona(zonaS13: string, codigo: string): string {
  return `${codigo[0].toUpperCase()} ${NOMBRE_ZONA[zonaS13] ?? zonaS13}`;
}

/** d/m/aa o dd/mm/aa → YYYY-MM-DD (siglo 2000). null si no se puede leer. */
function fecha(s: string | undefined): string | null {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/.exec((s ?? "").trim());
  if (!m) return null;
  const y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
  const iso = `${y}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  const d = new Date(iso + "T00:00:00Z");
  return isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== iso ? null : iso;
}

/** Nombre "bonito" entre variantes auto-fusionadas: el que más tildes/mayúsculas tenga. */
function puntuar(n: string) {
  return (n.match(/[ÁÉÍÓÚÑáéíóúñª]/g)?.length ?? 0) * 2 + (n.match(/[A-ZÁÉÍÓÚÑ]/g)?.length ?? 0);
}

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Falta DATABASE_URL (copia .env.example a .env)");
  const reset = process.argv.includes("--reset");
  const cliente = postgres(url, { max: 1 });
  const db = drizzle(cliente, { schema });

  const [{ n }] = await db.execute<{ n: number }>(sql`select count(*)::int as n from congregacion`);
  if (n > 0 && !reset) {
    console.log("La base de datos ya tiene datos. Usa `npm run db:seed -- --reset` para borrarlo todo y recargar.");
    await cliente.end();
    return;
  }

  const filas: Fila[] = JSON.parse(readFileSync(join(process.cwd(), "data", "s13-2026-filas.json"), "utf8"));

  // Mapa de nombre normalizado → canónico
  const canonPorNorm = new Map<string, string>();
  for (const [canon, vars] of Object.entries(ALIAS)) {
    for (const v of [canon, ...vars]) canonPorNorm.set(normalizarNombre(v), canon);
  }
  const personasNorm = new Map<string, string>(); // norm canónico → nombre a mostrar
  function persona(nombreArchivo: string): string {
    const norm = normalizarNombre(nombreArchivo);
    const canon = canonPorNorm.get(norm);
    if (canon) {
      personasNorm.set(normalizarNombre(canon), canon);
      return normalizarNombre(canon);
    }
    const actual = personasNorm.get(norm);
    if (!actual || puntuar(nombreArchivo) > puntuar(actual)) personasNorm.set(norm, nombreArchivo.trim());
    return norm;
  }

  type T = { zona: string; codigo: string; nombre: string | null; info: string | null; revision: boolean; previa: string | null; personaNorm: string; inicio: string; fin: string | null };
  const ts: T[] = [];
  const avisos: string[] = [];
  for (const f of filas) {
    const codigo = f.codigo.replace(/\*+$/, "");
    const corr = CORRECCIONES[codigo];
    const fechas = (corr?.fechas ?? f.fechas).map(fecha);
    const inicio = fechas[0];
    const fin = fechas.length > 1 ? fechas[1] : null;
    if (!inicio || (fechas.length > 1 && !fin)) {
      avisos.push(`${codigo}: fechas ilegibles ${JSON.stringify(f.fechas)}, se omite la asignación`);
      continue;
    }
    if (fin && fin < inicio) {
      avisos.push(`${codigo}: fin anterior al inicio, se omite la asignación`);
      continue;
    }
    // "Última completada" solo se guarda si es anterior a la asignación importada
    const ult = fecha(f.ultima);
    const previa = ult && ult < inicio ? ult : null;
    if (!ult) avisos.push(`${codigo}: "última completada" ilegible (${f.ultima}), se ignora`);
    const info = [NOTAS[codigo], corr?.nota].filter(Boolean).join("\n") || null;
    ts.push({
      zona: nombreZona(f.zona, codigo),
      codigo,
      nombre: PUEBLOS[codigo] ?? null,
      info,
      revision: EN_REVISION.has(codigo),
      previa,
      personaNorm: persona(f.nombre),
      inicio,
      fin,
    });
  }

  await db.transaction(async (tx) => {
    if (reset) {
      await tx.execute(sql`TRUNCATE asignacion, territorio_archivo, territorio, persona, zona, usuario, congregacion RESTART IDENTITY CASCADE`);
    }
    const [org] = await tx
      .insert(schema.congregaciones)
      .values({
        nombre: process.env.SEED_ORG_NOMBRE || "Mi congregación",
        slug: normalizarSlug(process.env.SEED_ORG_NOMBRE || "Mi congregación"),
        // Complemento Territorios activo con el semáforo por defecto (90 y 120 días) y el filtro por defecto
        configuracion: {
          version: 1,
          componentes: {
            territorios: {
              activo: true,
              config: {
                semaforo: { diasAviso: 90, diasCaducado: 120 },
                filtroDefecto: { estado: "", zonaIds: [], orden: "zona", dir: "asc" },
              },
            },
          },
        },
      })
      .returning();

    const email = (process.env.SEED_ADMIN_EMAIL || "admin@territorios.local").toLowerCase();
    const password = process.env.SEED_ADMIN_PASSWORD; // opcional: solo para entrar en local sin Google
    await tx.insert(schema.usuarios).values({
      congregacionId: org.id,
      email,
      nombre: process.env.SEED_ADMIN_NOMBRE || "Administrador",
      rol: "admin",
      passwordHash: password ? await bcrypt.hash(password, 12) : null,
      debeCambiarPassword: true, // la contraseña inicial hay que cambiarla al entrar
    });

    const zonas = [...new Set(ts.map((t) => t.zona))];
    const zonaRows = await tx
      .insert(schema.zonas)
      .values(zonas.map((nombre) => ({ congregacionId: org.id, nombre })))
      .returning();
    const zonaId = new Map(zonaRows.map((z) => [z.nombre, z.id]));

    const personaRows = await tx
      .insert(schema.personas)
      .values([...personasNorm.entries()].map(([norm, nombre]) => ({ congregacionId: org.id, nombre, nombreNormalizado: norm })))
      .returning();
    const personaId = new Map(personaRows.map((p) => [p.nombreNormalizado, p.id]));

    const terrRows = await tx
      .insert(schema.territorios)
      .values(
        ts.map((t) => ({
          congregacionId: org.id,
          zonaId: zonaId.get(t.zona)!,
          codigo: t.codigo,
          nombre: t.nombre,
          informacionAdicional: t.info,
          enRevision: t.revision,
          ultimaCompletadaPrevia: t.previa,
        })),
      )
      .returning();
    const terrId = new Map(terrRows.map((t) => [t.codigo, t.id]));

    await tx.insert(schema.asignaciones).values(
      ts.map((t) => ({
        congregacionId: org.id,
        territorioId: terrId.get(t.codigo)!,
        personaId: personaId.get(t.personaNorm)!,
        fechaInicio: t.inicio,
        fechaFin: t.fin,
      })),
    );

    console.log(`Congregación "${org.nombre}" creada.`);
    console.log(`Administrador: ${email} (contraseña la de SEED_ADMIN_PASSWORD${process.env.SEED_ADMIN_PASSWORD ? "" : ": cambiame123"})`);
    console.log(`${zonaRows.length} zonas, ${terrRows.length} territorios, ${personaRows.length} personas, ${ts.length} asignaciones (${ts.filter((t) => !t.fin).length} abiertas).`);
  });

  for (const a of avisos) console.log("Aviso:", a);
  await cliente.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
