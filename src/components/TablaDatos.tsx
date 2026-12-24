import type { ReactNode } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

export type ColumnaDatos<T> = {
  clave: string;
  /** Contenido de la cabecera (puede ser un enlace para ordenar). */
  cabecera: ReactNode;
  /** Texto de la cabecera para la vista móvil, si la cabecera no es texto. */
  etiqueta?: string;
  celda: (fila: T) => ReactNode;
  /** Valores numéricos: alineados a la derecha en escritorio. */
  numerica?: boolean;
  /** Es el título de la fila en móvil. */
  principal?: boolean;
};

type Props<T> = {
  columnas: ColumnaDatos<T>[];
  filas: T[];
  /** Clave estable de cada fila. */
  claveFila: (fila: T) => string | number;
  /** Texto cuando no hay filas. */
  vacia?: ReactNode;
  /** Acciones de la fila (botones). Van en la última columna. */
  acciones?: (fila: T) => ReactNode;
  /** Cabecera de grupo: si devuelve algo, se muestra antes de la fila. */
  grupo?: (fila: T, anterior: T | undefined) => ReactNode | null;
  /** Clase extra por fila (p. ej. semáforo). */
  claseFila?: (fila: T) => string | undefined;
  /** Vista compacta para móvil: sustituye a las celdas en pantallas pequeñas. */
  vistaMovil?: (fila: T) => ReactNode;
};

/**
 * Tabla común. Hay una sola estructura por fila:
 * - Escritorio (md en adelante): tabla normal. Si no cabe, scroll horizontal solo dentro de la tabla.
 * - Móvil: cada fila se apila como tarjeta; cada celda muestra su etiqueta (data-label) y la columna
 *   principal va como título. La cabecera se oculta visualmente pero sigue en el DOM para lectores de pantalla.
 */
export function TablaDatos<T>({ columnas, filas, claveFila, vacia, acciones, grupo, claseFila, vistaMovil }: Props<T>) {
  if (filas.length === 0) {
    return <div className="rounded-lg border bg-card p-4 text-sm text-muted-foreground">{vacia ?? "Sin datos."}</div>;
  }
  const totalColumnas = columnas.length + (acciones ? 1 : 0);

  return (
    <div className="rounded-lg border bg-card max-md:border-0 max-md:bg-transparent">
      <Table>
        <TableHeader className="max-md:sr-only">
          <TableRow>
            {columnas.map((c) => (
              <TableHead key={c.clave} className={cn("md:h-11 md:px-4", c.numerica && "text-right")}>
                {c.cabecera}
              </TableHead>
            ))}
            {acciones && <TableHead className="w-px md:px-4" />}
          </TableRow>
        </TableHeader>
        <TableBody className="max-md:block">
          {filas.map((fila, i) => {
            const cabeceraGrupo = grupo?.(fila, filas[i - 1]);
            return (
              <FragmentoFila key={claveFila(fila)}>
                {cabeceraGrupo && (
                  <TableRow className="bg-muted hover:bg-muted max-md:mt-3 max-md:block max-md:rounded-none max-md:border-0 max-md:bg-transparent max-md:p-0 max-md:hover:bg-transparent">
                    <TableCell colSpan={totalColumnas} className="font-semibold max-md:block max-md:whitespace-normal max-md:p-0 max-md:text-base">
                      {cabeceraGrupo}
                    </TableCell>
                  </TableRow>
                )}
                <TableRow
                  className={cn(
                    "max-md:mb-3 max-md:block max-md:rounded-lg max-md:border max-md:bg-card",
                    !vistaMovil && "max-md:p-3",
                    vistaMovil && "max-md:mb-2 max-md:p-0",
                    claseFila?.(fila),
                  )}
                >
                  {vistaMovil && (
                    <TableCell colSpan={totalColumnas} className="md:hidden block p-0 whitespace-normal">
                      {vistaMovil(fila)}
                    </TableCell>
                  )}
                  {columnas.map((c) => (
                    <TableCell
                      key={c.clave}
                      data-label={c.principal ? undefined : etiquetaDe(c) ? `${etiquetaDe(c)}:` : undefined}
                      className={cn(
                        "md:px-4 md:py-3 max-md:whitespace-normal max-md:border-0 max-md:p-1 max-md:text-left",
                        vistaMovil ? "max-md:hidden" : "max-md:block",
                        !c.principal &&
                          "max-md:before:mr-2 max-md:before:font-normal max-md:before:text-muted-foreground max-md:before:content-[attr(data-label)]",
                        c.principal && "max-md:text-base max-md:font-semibold max-md:break-words",
                        c.numerica && "text-right tabular-nums max-md:text-left",
                      )}
                    >
                      {c.celda(fila)}
                    </TableCell>
                  ))}
                  {acciones && (
                    <TableCell className="text-right md:px-4 md:py-3 max-md:block max-md:border-0 max-md:p-1 max-md:pt-2 max-md:text-left">
                      <div className="flex flex-wrap items-center gap-2 max-md:justify-start md:justify-end">{acciones(fila)}</div>
                    </TableCell>
                  )}
                </TableRow>
              </FragmentoFila>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

function etiquetaDe<T>(c: ColumnaDatos<T>): string {
  return c.etiqueta ?? (typeof c.cabecera === "string" ? c.cabecera : "");
}

/** Agrupa cabecera de grupo y fila sin añadir elementos al DOM. */
function FragmentoFila({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
