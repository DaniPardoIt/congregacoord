import Link from "next/link";
import { TerritoriosNoDisponible } from "@/components/TerritoriosNoDisponible";
import { notFound } from "next/navigation";
import { configTerritorios, territoriosActivo } from "@/lib/complementos";
import { requerirEnCongregacion, puede } from "@/lib/sesion";
import { listarTerritorios, listarZonas, NOMBRE_ESTADO, type Estado, type FilaTerritorio } from "@/lib/territorios";
import { compararCodigo, fmtFecha } from "@/lib/util";
import { EtiquetaEstado, Punto } from "@/components/Semaforo";
import { ApiForm } from "@/components/ApiForm";
import { FiltrosListado } from "@/components/FiltrosListado";
import { TablaDatos, type ColumnaDatos } from "@/components/TablaDatos";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChevronDown } from "lucide-react";
import { PaginacionListado, TAMANO_PAGINA, paginaDesdeParametro } from "@/components/PaginacionListado";

type SP = Promise<Record<string, string | string[] | undefined>>;

const ORDENES = ["zona", "codigo", "nombre", "estado", "fecha", "persona", "dias"] as const;
type Orden = (typeof ORDENES)[number];

function lista(v: string | string[] | undefined): string[] {
  return v === undefined ? [] : Array.isArray(v) ? v : [v];
}

export default async function TerritoriosPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: SP }) {
  const { slug } = await params;
  const ruta = `/congregacion/${slug}`;
  const api = `/api/congregacion/${slug}`;
  const u = await requerirEnCongregacion(slug);
  if (!(await territoriosActivo(u.congregacionId))) return <TerritoriosNoDisponible />;
  if (!puede(u.rol, "editar")) notFound();
  const sp = await searchParams;
  const uno = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  // Sin ningún parámetro en la URL se aplica el filtro por defecto de la configuración
  const defecto = (await configTerritorios(u.congregacionId)).filtroDefecto;
  const sinParametros = Object.keys(sp).length === 0;
  const q = sinParametros ? "" : uno(sp.q).trim().toLowerCase().slice(0, 100);
  const zonasSel = sinParametros ? defecto.zonaIds : lista(sp.zona).map(Number).filter((n) => Number.isInteger(n) && n > 0);
  // ninguna=1: el usuario desmarcó todas las zonas; el listado debe salir vacío
  const ninguna = !sinParametros && uno(sp.ninguna) === "1";
  const estado = sinParametros ? defecto.estado : uno(sp.estado);
  const orden: Orden = sinParametros ? defecto.orden : ORDENES.includes(sp.orden as Orden) ? (sp.orden as Orden) : "zona";
  const desc = sinParametros ? defecto.dir === "desc" : sp.dir === "desc";

  const [todas, zonas] = await Promise.all([listarTerritorios(u.congregacionId), listarZonas(u.congregacionId)]);

  let filas = todas.filter((t) => {
    if (estado && t.estado !== estado) return false;
    if (ninguna) return false;
    if (zonasSel.length && !zonasSel.includes(t.zonaId)) return false;
    if (q && !`${t.codigo} ${t.nombre ?? ""} ${t.personaRef ?? ""}`.toLowerCase().includes(q)) return false;
    return true;
  });

  const cmp: Record<Orden, (a: FilaTerritorio, b: FilaTerritorio) => number> = {
    zona: (a, b) => a.zona.localeCompare(b.zona, "es") || compararCodigo(a.codigo, b.codigo),
    codigo: (a, b) => compararCodigo(a.codigo, b.codigo),
    nombre: (a, b) => (a.nombre ?? "").localeCompare(b.nombre ?? "", "es") || compararCodigo(a.codigo, b.codigo),
    estado: (a, b) => NOMBRE_ESTADO[a.estado].localeCompare(NOMBRE_ESTADO[b.estado], "es") || compararCodigo(a.codigo, b.codigo),
    fecha: (a, b) => (a.fechaRef ?? "").localeCompare(b.fechaRef ?? "") || compararCodigo(a.codigo, b.codigo),
    persona: (a, b) => (a.personaRef ?? "").localeCompare(b.personaRef ?? "", "es") || compararCodigo(a.codigo, b.codigo),
    dias: (a, b) => (a.dias ?? 0) - (b.dias ?? 0) || compararCodigo(a.codigo, b.codigo),
  };
  if (orden === "dias") {
    // Sin días: siempre al final, en cualquier dirección
    const con = filas.filter((t) => t.dias !== null).sort(cmp.dias);
    if (desc) con.reverse();
    filas = [...con, ...filas.filter((t) => t.dias === null)];
  } else {
    filas = filas.sort(cmp[orden]);
    if (desc) filas.reverse();
  }
  const agrupar = orden === "zona";
  // Paginación en el servidor: el total de filas filtradas se mantiene para el contador
  const totalFiltradas = filas.length;
  const pagina = paginaDesdeParametro(sp.page);
  const paginasTotales = Math.max(1, Math.ceil(totalFiltradas / TAMANO_PAGINA));
  const paginaActual = Math.min(pagina, paginasTotales);
  filas = filas.slice((paginaActual - 1) * TAMANO_PAGINA, paginaActual * TAMANO_PAGINA);
  // Secciones por zona para la vista móvil (la misma zona puede aparecer en varias páginas)
  const zonasAgrupadas: { zona: string; filas: FilaTerritorio[] }[] = [];
  for (const f of filas) {
    const ultima = zonasAgrupadas[zonasAgrupadas.length - 1];
    if (ultima && ultima.zona === f.zona) ultima.filas.push(f);
    else zonasAgrupadas.push({ zona: f.zona, filas: [f] });
  }

  const asignados = todas.filter((t) => t.estado === "asignado");
  const cuenta = {
    total: todas.length,
    asignados: asignados.length,
    ok: asignados.filter((t) => t.semaforo === "ok").length,
    warning: asignados.filter((t) => t.semaforo === "warning").length,
    ko: asignados.filter((t) => t.semaforo === "ko").length,
    disponibles: todas.filter((t) => t.estado === "disponible" || t.estado === "nunca").length,
    revision: todas.filter((t) => t.estado === "revision").length,
  };

  const base = new URLSearchParams();
  if (q) base.set("q", q);
  zonasSel.forEach((z) => base.append("zona", String(z)));
  if (ninguna) base.set("ninguna", "1");
  if (estado) base.set("estado", estado);

  function urlOrden(o: Orden) {
    const p = new URLSearchParams(base);
    p.set("orden", o);
    if (o === orden && !desc) p.set("dir", "desc");
    return `${ruta}/territorios?${p}`;
  }
  const flecha = (o: Orden) => (o === orden ? (desc ? " ▼" : " ▲") : "");
  const cabecera = (o: Orden, texto: string) => <Link href={urlOrden(o)} className="underline-offset-4 hover:underline">{texto}{flecha(o)}</Link>;

  const gestionar = puede(u.rol, "gestionar");

  const columnas: ColumnaDatos<FilaTerritorio>[] = [
    { clave: "codigo", cabecera: cabecera("codigo", "Código"), etiqueta: "Código", principal: true, celda: (t) => <Link href={`${ruta}/territorios/${t.id}`} className="font-semibold underline-offset-4 hover:underline">{t.codigo}</Link> },
    { clave: "nombre", cabecera: cabecera("nombre", "Nombre"), etiqueta: "Nombre", celda: (t) => t.nombre ?? "" },
    { clave: "zona", cabecera: cabecera("zona", "Zona"), etiqueta: "Zona", celda: (t) => <Link href={`${ruta}/territorios/zonas/${t.zonaId}`} className="underline-offset-4 hover:underline">{t.zona}</Link> },
    { clave: "estado", cabecera: cabecera("estado", "Estado"), etiqueta: "Estado", celda: (t) => <EtiquetaEstado estado={t.estado} /> },
    { clave: "fecha", cabecera: cabecera("fecha", "Fecha ref."), etiqueta: "Fecha ref.", celda: (t) => fmtFecha(t.fechaRef) },
    { clave: "dias", cabecera: cabecera("dias", "Días"), etiqueta: "Días", numerica: true, celda: (t) => <><Punto s={t.semaforo} />{t.dias ?? ""}</> },
    {
      clave: "persona",
      cabecera: cabecera("persona", "Publicador"), etiqueta: "Publicador",
      celda: (t) => (t.personaRefId ? <Link href={`${ruta}/personas/${t.personaRefId}`} className="underline-offset-4 hover:underline">{t.personaRef}</Link> : ""),
    },
  ];

  return (
    <>
      <h1>Territorios</h1>

      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
        <span className="flex items-center gap-1.5"><Punto s="warning" /><b className="font-semibold text-foreground tabular-nums">{cuenta.warning}</b> con aviso</span>
        <span className="flex items-center gap-1.5"><Punto s="ko" /><b className="font-semibold text-foreground tabular-nums">{cuenta.ko}</b> caducados</span>
        <span className="flex items-center gap-1.5"><span className="inline-block size-2.5 rounded-full bg-muted-foreground/40" aria-hidden /><b className="font-semibold text-foreground tabular-nums">{cuenta.disponibles}</b> disponibles</span>
      </div>

      <div className="mb-4">
        <FiltrosListado q={sinParametros ? "" : q} estado={estado} zonaIds={zonasSel} zonas={zonas.map((z) => ({ id: z.id, nombre: z.nombre }))} destino={`${ruta}/territorios`} />
        {ninguna && <p className="rounded-lg border bg-card p-4 text-sm text-muted-foreground">Ninguna zona seleccionada. Marca al menos una zona para ver territorios.</p>}
      </div>

      <p className="mb-3 text-sm text-muted-foreground">{totalFiltradas} territorios</p>

      {agrupar ? (
        <div className="grid gap-2 md:hidden">
          {zonasAgrupadas.map((g) => (
            <details key={g.zona} open className="group rounded-lg border bg-card [&_summary::-webkit-details-marker]:hidden">
              <summary className="sticky top-14 z-10 flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-t-lg bg-background px-3 py-2 font-semibold select-none">
                <span className="flex items-center gap-2">
                  <ChevronDown aria-hidden="true" className="size-4 transition-transform group-open:rotate-180" />
                  {g.zona}
                </span>
                <span className="text-sm font-normal text-muted-foreground tabular-nums">{g.filas.length}</span>
              </summary>
              <TablaDatos<FilaTerritorio>
                filas={g.filas}
                claveFila={(t) => t.id}
                vacia="No hay territorios con estos filtros."
          columnas={columnas}
          claseFila={(t) => (t.semaforo === "ko" ? "bg-ko-soft" : t.semaforo === "warning" ? "bg-warning-soft" : undefined)}
          vistaMovil={(t) => (
            <Link href={`${ruta}/territorios/${t.id}`} className="flex min-h-11 flex-col justify-center gap-0.5 rounded-lg px-3 py-2 hover:no-underline">
              <span className="flex items-center gap-2">
                <span className="font-semibold">{t.codigo}</span>
                <EtiquetaEstado estado={t.estado} />
                <span className="ml-auto flex items-center gap-1.5 text-sm tabular-nums"><Punto s={t.semaforo} />{t.dias !== null ? `${t.dias} d` : ""}</span>
              </span>
              <span className="truncate text-sm text-muted-foreground">
                {t.personaRef ?? (t.estado === "disponible" || t.estado === "nunca" ? (t.fechaRef ? `Disponible desde ${fmtFecha(t.fechaRef)}` : "Disponible") : t.nombre ?? "")}
              </span>
            </Link>
          )}
              />
            </details>
          ))}
        </div>
      ) : null}
      <div className={agrupar ? "hidden md:block" : undefined}>
        <TablaDatos<FilaTerritorio>
            columnas={columnas}
            filas={filas}
            claveFila={(t) => t.id}
            vacia="No hay territorios con estos filtros."
            grupo={agrupar ? (t, anterior) => (!anterior || anterior.zona !== t.zona ? <Link href={`${ruta}/territorios/zonas/${t.zonaId}`} className="underline-offset-4 hover:underline">{t.zona}</Link> : null) : undefined}
            claseFila={(t) => (t.semaforo === "ko" ? "bg-ko-soft" : t.semaforo === "warning" ? "bg-warning-soft" : undefined)}
            vistaMovil={(t) => (
              <Link href={`${ruta}/territorios/${t.id}`} className="flex min-h-11 flex-col justify-center gap-0.5 rounded-lg px-3 py-2 hover:no-underline">
                <span className="flex items-center gap-2">
                  <span className="font-semibold">{t.codigo}</span>
                  <EtiquetaEstado estado={t.estado} />
                  <span className="ml-auto flex items-center gap-1.5 text-sm tabular-nums"><Punto s={t.semaforo} />{t.dias !== null ? `${t.dias} d` : ""}</span>
                </span>
                <span className="truncate text-sm text-muted-foreground">
                  {t.personaRef ?? (t.estado === "disponible" || t.estado === "nunca" ? (t.fechaRef ? `Disponible desde ${fmtFecha(t.fechaRef)}` : "Disponible") : t.nombre ?? "")}
                </span>
              </Link>
            )}
          />
      </div>

      <PaginacionListado pagina={paginaActual} total={totalFiltradas} urlBase={`${ruta}/territorios`} parametros={new URLSearchParams([...base, ["orden", orden], ...(desc ? [["dir", "desc"]] : [])])} />

      {gestionar && (
        <Card className="mt-8">
          <CardHeader>
            <CardTitle>Nuevo territorio</CardTitle>
          </CardHeader>
          <CardContent>
            <ApiForm
              url="/api/territorios"
              boton="Crear"
              resetear
              disposicion="linea"
              campos={[
                { tipo: "texto", nombre: "codigo", etiqueta: "Código", requerido: true, maxLength: 20 },
                { tipo: "texto", nombre: "nombre", etiqueta: "Nombre (opcional)", maxLength: 120 },
                { tipo: "select", nombre: "zonaId", etiqueta: "Zona", requerido: true, opciones: zonas.map((z) => ({ valor: String(z.id), texto: z.nombre })) },
              ]}
            />
          </CardContent>
        </Card>
      )}
    </>
  );
}
