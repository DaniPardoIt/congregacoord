import { NextResponse } from "next/server";
import { z } from "zod";

export type Params = { params: Promise<{ slug: string; id: string }> };
/** Contexto de rutas de sistema con id (sin congregación). */
export type IdParams = { params: Promise<{ id: string }> };
/** Contexto de rutas sin id: solo la congregación. */
export type SlugParams = { params: Promise<{ slug: string }> };

const MAX_ID = 2_147_483_647; // integer de PostgreSQL
/** Tamaño máximo del cuerpo JSON de una petición. */
const MAX_CUERPO = 32 * 1024;

export async function leerId(ctx: IdParams): Promise<number> {
  const { id } = await ctx.params;
  const n = Number(id);
  return Number.isInteger(n) && n > 0 && n <= MAX_ID ? n : -1;
}

class ErrorCuerpo extends Error {
  constructor(
    msg: string,
    public status: number,
  ) {
    super(msg);
  }
}

/**
 * Lee el cuerpo JSON exigiendo Content-Type: application/json (los formularios de
 * otros sitios no pueden enviarlo sin permiso CORS: defensa adicional contra CSRF)
 * y un tamaño máximo.
 */
async function leerJson(req: Request): Promise<unknown> {
  const tipo = req.headers.get("content-type") ?? "";
  if (!tipo.toLowerCase().startsWith("application/json"))
    throw new ErrorCuerpo("Se esperaba Content-Type: application/json", 415);
  const declarado = Number(req.headers.get("content-length") ?? 0);
  if (declarado > MAX_CUERPO) throw new ErrorCuerpo("Petición demasiado grande", 413);
  const textoCuerpo = await req.text();
  if (textoCuerpo.length > MAX_CUERPO) throw new ErrorCuerpo("Petición demasiado grande", 413);
  try {
    return textoCuerpo ? JSON.parse(textoCuerpo) : {};
  } catch {
    throw new ErrorCuerpo("JSON no válido", 400);
  }
}

/**
 * Lee y valida el cuerpo con un esquema zod. Devuelve los datos o una respuesta de error.
 * Uso: `const b = await validar(req, Esquema); if (b instanceof NextResponse) return b;`
 */
export async function validar<T extends z.ZodType>(req: Request, esquema: T): Promise<z.infer<T> | NextResponse> {
  let crudo: unknown;
  try {
    crudo = await leerJson(req);
  } catch (e) {
    if (e instanceof ErrorCuerpo) return NextResponse.json({ error: e.message }, { status: e.status });
    throw e;
  }
  const r = esquema.safeParse(crudo);
  if (!r.success) {
    const primero = r.error.issues[0];
    return NextResponse.json({ error: primero?.message ?? "Datos no válidos" }, { status: 400 });
  }
  return r.data;
}
