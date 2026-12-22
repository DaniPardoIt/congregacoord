import { exigirTerritorios } from "@/lib/complementos";
import { NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { error, puede, usuarioApiCongregacion } from "@/lib/sesion";
import { personaDeUsuario } from "@/lib/misTerritorios";
import { leerId, type Params } from "@/lib/api";
import { obtenerTerritorio } from "@/lib/territorios";
import { MAX_ARCHIVO, contentDisposition, detectarTipo, limpiarNombreArchivo } from "@/lib/archivos";

/** Devuelve el plano para verlo embebido en la ficha (o descargarlo con ?descargar=1). */
export async function GET(req: Request, ctx: Params) {
  const u = await usuarioApiCongregacion("leer", (await ctx.params).slug);
  if (u instanceof NextResponse) return u;
  const off = await exigirTerritorios(u.congregacionId);
  if (off) return off;
  const id = await leerId(ctx);
  const t = await obtenerTerritorio(u.congregacionId, id);
  if (!t) return error("Territorio no encontrado", 404);
  if (!puede(u.rol, "editar")) {
    // Un publicador solo ve el plano de un territorio que tiene asignado ahora
    const persona = await personaDeUsuario(u.id);
    const abierta = persona
      ? await db
          .select({ id: schema.asignaciones.id })
          .from(schema.asignaciones)
          .where(and(eq(schema.asignaciones.territorioId, id), eq(schema.asignaciones.personaId, persona), isNull(schema.asignaciones.fechaFin)))
      : [];
    if (abierta.length === 0) return error("No tienes asignado este territorio", 403);
  }
  const [a] = await db.select().from(schema.territorioArchivos).where(eq(schema.territorioArchivos.territorioId, id));
  if (!a) return error("Este territorio no tiene plano", 404);
  const descargar = new URL(req.url).searchParams.has("descargar");
  return new Response(new Uint8Array(a.datos), {
    headers: {
      "Content-Type": a.tipo,
      "Content-Length": String(a.datos.length),
      "Content-Disposition": contentDisposition(descargar ? "attachment" : "inline", a.nombreArchivo),
      // Es una imagen que se ve con una etiqueta <img>: no se embebe en marcos y solo la cachea el navegador
      "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
      "X-Frame-Options": "DENY",
      "Cache-Control": "private, max-age=3600",
    },
  });
}

/** Sube o reemplaza el plano (multipart/form-data, campo "archivo"). */
export async function PUT(req: Request, ctx: Params) {
  const u = await usuarioApiCongregacion("gestionar", (await ctx.params).slug);
  if (u instanceof NextResponse) return u;
  const off = await exigirTerritorios(u.congregacionId);
  if (off) return off;
  const id = await leerId(ctx);
  const t = await obtenerTerritorio(u.congregacionId, id);
  if (!t) return error("Territorio no encontrado", 404);

  const declarado = Number(req.headers.get("content-length") ?? 0);
  if (declarado > MAX_ARCHIVO + 64 * 1024) return error("El archivo pesa más de 4 MB", 413);
  let archivo: FormDataEntryValue | null;
  try {
    archivo = (await req.formData()).get("archivo");
  } catch {
    return error("Envía el archivo como formulario (multipart/form-data)", 415);
  }
  if (!(archivo instanceof File) || archivo.size === 0) return error("Elige un archivo");
  if (archivo.size > MAX_ARCHIVO) return error("El archivo pesa más de 4 MB", 413);
  const datos = Buffer.from(await archivo.arrayBuffer());
  const tipo = detectarTipo(datos);
  if (!tipo) return error("Solo se admiten imágenes PNG, JPG o WebP");

  const valores = { nombreArchivo: limpiarNombreArchivo(archivo.name), tipo, tamano: datos.length, datos };
  await db
    .insert(schema.territorioArchivos)
    .values({ territorioId: id, ...valores })
    .onConflictDoUpdate({ target: schema.territorioArchivos.territorioId, set: valores });
  return NextResponse.json({ ok: true, nombreArchivo: valores.nombreArchivo, tamano: valores.tamano });
}

/** Quita el plano del territorio. */
export async function DELETE(_req: Request, ctx: Params) {
  const u = await usuarioApiCongregacion("gestionar", (await ctx.params).slug);
  if (u instanceof NextResponse) return u;
  const off = await exigirTerritorios(u.congregacionId);
  if (off) return off;
  const id = await leerId(ctx);
  const t = await obtenerTerritorio(u.congregacionId, id);
  if (!t) return error("Territorio no encontrado", 404);
  await db.delete(schema.territorioArchivos).where(eq(schema.territorioArchivos.territorioId, id));
  return NextResponse.json({ ok: true });
}
