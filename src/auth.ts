import NextAuth, { CredentialsSignin } from "next-auth";
import type { Provider } from "next-auth/providers";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import bcrypt from "bcryptjs";
import { and, eq, isNull, lt, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Rol } from "@/db/schema";
import { googleActivo, passwordActivo } from "@/lib/acceso";
import { COSTE_BCRYPT, compararPassword, hashPassword } from "@/lib/password";
import { contarIntento, devolverIntento, huellaEmail, ipDe, registrarEvento } from "@/lib/limite";

/** Tras este número de fallos seguidos la cuenta se bloquea BLOQUEO_MIN minutos. */
const MAX_FALLOS_CUENTA = 5;
const BLOQUEO_MIN = 15;
/** Intentos de login por IP en 15 minutos (cualquier email). */
const MAX_INTENTOS_IP = 20;

class Bloqueado extends CredentialsSignin {
  code = "bloqueado";
}

const providers: Provider[] = [];

if (googleActivo) {
  providers.push(
    Google({
      clientId: process.env.AUTH_GOOGLE_ID,
      clientSecret: process.env.AUTH_GOOGLE_SECRET,
      checks: ["pkce", "state"],
      authorization: { params: { prompt: "select_account" } },
    }),
  );
}

if (passwordActivo) {
  providers.push(
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Contraseña", type: "password" },
      },
      async authorize(credentials, request) {
        const email = String(credentials?.email ?? "").trim().toLowerCase().slice(0, 254);
        const password = String(credentials?.password ?? "");
        const ip = request ? ipDe(request.headers) : "desconocida";
        const claveIp = `login-ip:${ip}`;
        if (!email || !password) throw new CredentialsSignin();

        // El intento se cuenta ANTES de comprobar la contraseña, para que las peticiones
        // simultáneas no se salten el límite. Si el login es correcto, se devuelve.
        if (contarIntento(claveIp, MAX_INTENTOS_IP, 15 * 60_000).bloqueado) {
          registrarEvento("login_limite_ip", { ip });
          throw new Bloqueado();
        }

        const us = schema.usuarios;
        // Una sola sentencia: PostgreSQL serializa los intentos sobre la misma cuenta
        const [u] = await db
          .update(us)
          .set({
            intentosFallidos: sql`case when ${us.intentosFallidos} + 1 >= ${MAX_FALLOS_CUENTA} then 0 else ${us.intentosFallidos} + 1 end`,
            bloqueadoHasta: sql`case when ${us.intentosFallidos} + 1 >= ${MAX_FALLOS_CUENTA} then now() + ${BLOQUEO_MIN} * interval '1 minute' else null end`,
          })
          .where(and(eq(us.email, email), or(isNull(us.bloqueadoHasta), lt(us.bloqueadoHasta, sql`now()`))))
          .returning();

        // Se compara siempre, exista o no la cuenta, para no revelar qué emails existen
        const ok = await compararPassword(password, u?.passwordHash);
        if (!u || !u.activo || !ok) {
          registrarEvento(u?.bloqueadoHasta ? "cuenta_bloqueada" : "login_fallido", { ip, cuenta: huellaEmail(email) });
          throw new CredentialsSignin();
        }

        devolverIntento(claveIp);
        const cambios: Partial<typeof us.$inferInsert> = { intentosFallidos: 0, bloqueadoHasta: null };
        if (u.passwordHash && bcrypt.getRounds(u.passwordHash) < COSTE_BCRYPT)
          cambios.passwordHash = await hashPassword(password);
        await db.update(us).set(cambios).where(eq(us.id, u.id));
        registrarEvento("login_correcto", { ip, usuario: u.id, via: "password" });
        return { id: String(u.id), email: u.email, name: u.nombre };
      },
    }),
  );
}

/**
 * Decide si una cuenta de Google puede entrar: su email tiene que estar verificado y dado de
 * alta por un administrador. En el primer acceso se guarda el identificador de Google ("sub");
 * después solo entra esa misma cuenta, aunque otra llegara a tener el mismo email.
 */
async function autorizarGoogle(sub: string, emailGoogle: unknown, verificado: unknown): Promise<boolean> {
  const email = String(emailGoogle ?? "").trim().toLowerCase();
  if (!sub || !email || verificado !== true) return false;
  const us = schema.usuarios;
  const [u] = await db
    .update(us)
    .set({ googleSub: sub })
    .where(and(eq(us.email, email), eq(us.activo, true), or(isNull(us.googleSub), eq(us.googleSub, sub))))
    .returning({ id: us.id });
  return !!u;
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  // La sesión se renueva con el uso; caduca tras 7 días sin actividad.
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 7 },
  pages: { signIn: "/", error: "/" },
  trustHost: true,
  providers,
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider === "credentials") return passwordActivo;
      if (account?.provider !== "google") return false;
      const sub = account.providerAccountId;
      let ok = false;
      try {
        ok = await autorizarGoogle(sub, profile?.email, profile?.email_verified);
      } catch (e) {
        // P. ej. esa cuenta de Google ya está vinculada a otro usuario
        console.error("Error al autorizar la cuenta de Google", e);
      }
      registrarEvento(ok ? "login_correcto" : "login_google_rechazado", { via: "google", cuenta: huellaEmail(String(profile?.email ?? "")) });
      return ok || "/?error=no_autorizado";
    },
    /**
     * En cada petición se vuelve a leer el usuario de la base de datos: así, desactivar a un
     * usuario o cambiarle el rol surte efecto al instante.
     */
    async jwt({ token, user, account }) {
      const us = schema.usuarios;
      const esLogin = Boolean(user && account);
      if (esLogin) token.via = account!.provider;
      // Al activar Google dejan de valer las sesiones abiertas con contraseña
      if (token.via !== "google" && !passwordActivo) return null;

      const uid = Number(esLogin ? user.id : token.uid);
      const filtro =
        esLogin && token.via === "google"
          ? eq(us.googleSub, account!.providerAccountId)
          : Number.isInteger(uid) && uid > 0
            ? eq(us.id, uid)
            : null;
      if (!filtro) return null;
      const [u] = await db
        .select({
          id: us.id,
          email: us.email,
          nombre: us.nombre,
          activo: us.activo,
          rol: us.rol,
          congregacionId: us.congregacionId,
          versionSesion: us.versionSesion,
          debeCambiarPassword: us.debeCambiarPassword,
        })
        .from(us)
        .where(filtro)
        .limit(1);
      if (!u || !u.activo) return null;
      if (esLogin) {
        token.uid = u.id;
        token.sv = u.versionSesion;
      } else if (u.versionSesion !== token.sv) return null;
      token.rol = u.rol;
      token.congregacionId = u.congregacionId;
      // Quien entra con Google no tiene contraseña que cambiar
      token.debeCambiarPassword = token.via !== "google" && u.debeCambiarPassword;
      token.name = u.nombre;
      token.email = u.email;
      delete token.picture;
      return token;
    },
    session({ session, token }) {
      session.user.id = String(token.uid);
      session.user.congregacionId = (token.congregacionId as number | null) ?? null;
      session.user.rol = token.rol as Rol;
      session.user.debeCambiarPassword = Boolean(token.debeCambiarPassword);
      return session;
    },
  },
});
