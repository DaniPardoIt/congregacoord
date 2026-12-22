import Link from "next/link";
import { redirect } from "next/navigation";
import type { Session } from "next-auth";
import { eq } from "drizzle-orm";
import { auth, signIn } from "@/auth";
import { db, schema } from "@/db";
import { googleActivo } from "@/lib/acceso";
import { FcGoogle } from "react-icons/fc";
import { FondoAnimado } from "@/components/FondoAnimado";
import styles from "./landing.module.css";

type Acceso = { href: string; texto: string } | null;

/** Qué ofrece la landing a quien ya ha entrado. Solo enlaces: nunca redirige. */
async function accesoDeSesion(user: NonNullable<Session["user"]>): Promise<Acceso> {
  if (user.debeCambiarPassword) return { href: "/cambiar-password", texto: "Cambiar contraseña para continuar" };
  if (user.rol === "superadmin") return { href: "/sistema/congregaciones", texto: "Ir al sistema" };
  const [c] = await db
    .select({ slug: schema.congregaciones.slug })
    .from(schema.congregaciones)
    .where(eq(schema.congregaciones.id, user.congregacionId ?? -1));
  if (!c) return null;
  return { href: `/congregacion/${c.slug}`, texto: "Ir a mi congregación" };
}

/** Mensaje para el parámetro ?error= que Auth.js devuelve a esta página. */
function mensajeDeError(error: string): string {
  return "No se ha podido entrar con Google. Inténtalo de nuevo.";
}

export default async function Inicio({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; entrado?: string }>;
}) {
  const s = await auth();
  const acceso = s?.user ? await accesoDeSesion(s.user) : null;
  const { error, entrado } = await searchParams;

  // Tras entrar con Google vuelve aquí con ?entrado=1: se lleva a cada uno a su sitio.
  // Solo en ese caso; visitar "/" después no redirige.
  if (entrado === "1" && acceso) redirect(acceso.href);

  async function entrarConGoogle() {
    "use server";
    await signIn("google", { redirectTo: "/?entrado=1" });
  }

  return (
    <main className={styles.pagina}>
      <FondoAnimado />

      <section className={styles.tarjeta}>
        <h1 className={styles.titulo}>Congregacoor</h1>
        <p className={styles.texto}>Gestión de territorios y asignaciones para congregaciones.</p>

        {acceso === null && googleActivo && (
          <form action={entrarConGoogle}>
            <button type="submit" className={styles.boton}>
              <FcGoogle className={styles.logo} aria-hidden="true" />
              Entrar con Google
            </button>
          </form>
        )}
        {acceso === null && !googleActivo && (
          <p className={styles.aviso}>Falta configurar el acceso con Google (AUTH_GOOGLE_ID y AUTH_GOOGLE_SECRET).</p>
        )}
        {acceso && (
          <Link className={styles.boton} href={acceso.href}>{acceso.texto}</Link>
        )}
        {error && acceso === null && <p className={styles.aviso} role="alert">{mensajeDeError(error)}</p>}
      </section>

      <footer className={styles.pie}>
        <Link href="/aviso-legal">Aviso legal</Link>
        <span aria-hidden="true"> · </span>
        <Link href="/privacidad">Política de privacidad</Link>
      </footer>
    </main>
  );
}
