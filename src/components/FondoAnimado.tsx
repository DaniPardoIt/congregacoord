"use client";

import { useEffect, useRef } from "react";
import styles from "@/app/landing.module.css";

const aleatorio = (min: number, max: number) => min + Math.random() * (max - min);

/**
 * Fondo animado de la landing. Tras montar, da a cada masa una velocidad, un desfase,
 * un recorrido y una escala aleatorios, así que cambia en cada carga. Antes de montar
 * usa los valores por defecto de la hoja de estilos (el servidor no tiene aleatoriedad).
 */
export function FondoAnimado() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const masas = ref.current?.querySelectorAll<HTMLElement>("[data-masa]") ?? [];
    masas.forEach((m) => {
      const duracion = aleatorio(6, 9);
      m.style.setProperty("--dur", `${duracion.toFixed(2)}s`);
      m.style.setProperty("--retraso", `${(-aleatorio(0, duracion)).toFixed(2)}s`);
      m.style.setProperty("--x1", `${aleatorio(-12, 12).toFixed(2)}rem`);
      m.style.setProperty("--y1", `${aleatorio(-9, 9).toFixed(2)}rem`);
      m.style.setProperty("--x2", `${aleatorio(-12, 12).toFixed(2)}rem`);
      m.style.setProperty("--y2", `${aleatorio(-9, 9).toFixed(2)}rem`);
      m.style.setProperty("--escala", aleatorio(0.9, 1.15).toFixed(3));
    });
  }, []);

  return (
    <div ref={ref} className={styles.fondo} aria-hidden="true">
      <span data-masa className={`${styles.blob} ${styles.blob1}`} />
      <span data-masa className={`${styles.blob} ${styles.blob2}`} />
      <span data-masa className={`${styles.blob} ${styles.blob3}`} />
    </div>
  );
}
