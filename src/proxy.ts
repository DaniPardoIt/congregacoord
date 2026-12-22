import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/auth";

const esProduccion = process.env.NODE_ENV === "production";
const METODOS_SEGUROS = new Set(["GET", "HEAD", "OPTIONS"]);

/** Rutas que exigen sesión. Sin sesión se responden como si no existieran (ver rewriteANoExiste). */
const PAGINAS_PROTEGIDAS = ["/congregacion", "/sistema", "/cambiar-password"];
const API_PROTEGIDA = ["/api/congregacion", "/api/sistema", "/api/cuenta", "/api/dev"];

function requiereSesion(pathname: string): boolean {
  const rutas = pathname.startsWith("/api/") ? API_PROTEGIDA : PAGINAS_PROTEGIDAS;
  return rutas.some((r) => pathname === r || pathname.startsWith(`${r}/`));
}

/**
 * Defensa contra CSRF en la API: las peticiones que modifican datos deben venir
 * del propio sitio (cabecera Origin igual al host). Auth.js protege sus rutas con su propio token.
 */
function origenPermitido(req: NextRequest): boolean {
  const sitio = req.headers.get("sec-fetch-site");
  if (sitio && sitio !== "same-origin" && sitio !== "none") return false;
  const origen = req.headers.get("origin");
  if (!origen) return false;
  let hostOrigen: string;
  try {
    hostOrigen = new URL(origen).host;
  } catch {
    return false;
  }
  const hosts = [req.headers.get("host"), req.headers.get("x-forwarded-host"), req.nextUrl.host].filter(Boolean);
  return hosts.includes(hostOrigen);
}

/**
 * Sin sesión, la petición se sirve como una ruta que no existe: el mismo 404 que cualquier
 * dirección inventada, sin redirección ni pistas sobre la estructura de la web.
 */
function rewriteANoExiste(req: NextRequest, csp: string | null): NextResponse {
  const destino = req.nextUrl.pathname.startsWith("/api/") ? "/api/no-existe" : "/no-existe";
  const res = NextResponse.rewrite(new URL(destino, req.url));
  if (csp) res.headers.set("Content-Security-Policy", csp);
  return res;
}

function cabeceraCsp(nonce: string): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${esProduccion ? "" : " 'unsafe-eval'"}`,
    // La interfaz usa atributos style="…" de React: hace falta 'unsafe-inline' solo para estilos
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    // Google: el formulario de login acaba redirigiendo a su página
    "form-action 'self' https://accounts.google.com",
    "frame-ancestors 'none'",
    ...(esProduccion ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
}

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (pathname.startsWith("/api/")) {
    if (!METODOS_SEGUROS.has(req.method) && !pathname.startsWith("/api/auth/") && !origenPermitido(req)) {
      return NextResponse.json({ error: "Origen no permitido" }, { status: 403 });
    }
    if (requiereSesion(pathname) && !(await auth())?.user) return rewriteANoExiste(req, null);
    return NextResponse.next();
  }

  // Páginas: Content-Security-Policy con nonce por petición
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = cabeceraCsp(nonce);
  if (requiereSesion(pathname) && !(await auth())?.user) return rewriteANoExiste(req, csp);
  const cabeceras = new Headers(req.headers);
  cabeceras.set("x-nonce", nonce);
  cabeceras.set("Content-Security-Policy", csp);
  const res = NextResponse.next({ request: { headers: cabeceras } });
  res.headers.set("Content-Security-Policy", csp);
  return res;
}

export const config = {
  matcher: [
    {
      source: "/((?!_next/static|_next/image|favicon.ico).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
