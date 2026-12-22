import Link from "next/link";
import { FondoAnimado } from "@/components/FondoAnimado";
import styles from "@/app/landing.module.css";

/** 404 de la aplicación: neutra, sin pistas. Mismo aspecto que la landing. */
export default function NoEncontrado() {
  return (
    <main className={styles.pagina}>
      <FondoAnimado />
      <section className={styles.tarjeta}>
        <span className={styles.emoji} aria-hidden="true">🙈</span>
        <h1 className={styles.titulo}>Página no encontrada</h1>
        <p className={styles.texto}>Esta página no existe.</p>
        <Link className={styles.boton} href="/">Ir a la página principal</Link>
      </section>
    </main>
  );
}
