"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import type { ConfigTerritorios } from "@/lib/complementos";
import { cn } from "@/lib/utils";

/** Bloque que depende de un interruptor de arriba: sangría y línea lateral para ver la jerarquía. */
function Anidado({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 border-l-2 border-primary/40 pl-4">{children}</div>;
}

type Zona = { id: number; nombre: string };
type Inicial = { nombre: string; pais: string; localidad: string; territoriosActivo: boolean; config: ConfigTerritorios };

const ESTADOS = [
  { valor: "", texto: "Todos" },
  { valor: "asignado", texto: "Asignado" },
  { valor: "disponible", texto: "Disponible" },
  { valor: "revision", texto: "En revisión" },
  { valor: "nunca", texto: "Nunca asignado" },
] as const;

const ORDENES = [
  { valor: "zona", texto: "Zona" },
  { valor: "codigo", texto: "Código" },
  { valor: "nombre", texto: "Nombre" },
  { valor: "estado", texto: "Estado" },
  { valor: "fecha", texto: "Fecha de referencia" },
  { valor: "persona", texto: "Publicador" },
  { valor: "dias", texto: "Días" },
] as const;

const ESTADO_VALORES = ["", "asignado", "disponible", "revision", "nunca"] as const;
const ORDEN_VALORES = ["zona", "codigo", "nombre", "estado", "fecha", "persona", "dias"] as const;

/** Valores del formulario. Los días y el filtro se validan solo si Territorios está activo. */
const Esquema = z
  .object({
    nombre: z.string().trim().min(1, "El nombre de la congregación no puede estar vacío").max(120, "Máximo 120 caracteres"),
    pais: z.string().trim().min(1, "Indica el país").max(80, "Máximo 80 caracteres"),
    localidad: z.string().trim().min(1, "Indica la localidad").max(80, "Máximo 80 caracteres"),
    activo: z.boolean(),
    diasAviso: z.number(),
    diasCaducado: z.number(),
    estado: z.enum(ESTADO_VALORES),
    zonaIds: z.array(z.number().int().positive()),
    orden: z.enum(ORDEN_VALORES),
    dir: z.enum(["asc", "desc"]),
    maxPorPublicador: z.number().nullable(),
    solicitudPermitir: z.boolean(),
    solicitudListado: z.boolean(),
    solicitudZonaIds: z.array(z.number().int().positive()),
    solicitudLimite: z.number(),
    solicitudAsignacionAutomatica: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (!v.activo) return;
    const rango = "Entre 1 y 3650 días";
    if (!Number.isInteger(v.diasAviso) || v.diasAviso < 1 || v.diasAviso > 3650)
      ctx.addIssue({ code: "custom", path: ["diasAviso"], message: rango });
    if (!Number.isInteger(v.diasCaducado) || v.diasCaducado < 1 || v.diasCaducado > 3650)
      ctx.addIssue({ code: "custom", path: ["diasCaducado"], message: rango });
    if (!ctx.issues.length && v.diasCaducado <= v.diasAviso)
      ctx.addIssue({ code: "custom", path: ["diasCaducado"], message: "Debe ser mayor que el de aviso" });
    if (v.maxPorPublicador !== null && (!Number.isInteger(v.maxPorPublicador) || v.maxPorPublicador < 1 || v.maxPorPublicador > 999))
      ctx.addIssue({ code: "custom", path: ["maxPorPublicador"], message: "Entre 1 y 999, o vacío para sin límite" });
    if (v.solicitudPermitir && v.solicitudListado && (!Number.isInteger(v.solicitudLimite) || v.solicitudLimite < 1 || v.solicitudLimite > 500))
      ctx.addIssue({ code: "custom", path: ["solicitudLimite"], message: "Entre 1 y 500" });
  });

type Valores = z.infer<typeof Esquema>;

function aValores(i: Inicial): Valores {
  return {
    nombre: i.nombre,
    pais: i.pais,
    localidad: i.localidad,
    activo: i.territoriosActivo,
    diasAviso: i.config.semaforo.diasAviso,
    diasCaducado: i.config.semaforo.diasCaducado,
    estado: i.config.filtroDefecto.estado,
    zonaIds: i.config.filtroDefecto.zonaIds,
    orden: i.config.filtroDefecto.orden,
    dir: i.config.filtroDefecto.dir,
    maxPorPublicador: i.config.maxPorPublicador,
    solicitudPermitir: i.config.solicitudes.permitir,
    solicitudListado: i.config.solicitudes.listado,
    solicitudZonaIds: i.config.solicitudes.zonaIds,
    solicitudLimite: i.config.solicitudes.limiteListado,
    solicitudAsignacionAutomatica: i.config.solicitudes.asignacionAutomatica,
  };
}

/**
 * Configuración global de la congregación: nombre, complemento Territorios (activo, semáforo y filtro).
 * Un único formulario (react-hook-form + zod) con un único Guardar en una barra inferior.
 */
export function FormularioConfiguracion({ api, inicial, version, zonas, editarIdentidad }: { api: string; inicial: Inicial; version: string; zonas: Zona[]; editarIdentidad: boolean }) {
  const router = useRouter();
  const [guardado, setGuardado] = useState<Valores>(() => aValores(inicial));
  const [pideCambioActivo, setPideCambioActivo] = useState(false);
  const form = useForm<Valores>({ resolver: zodResolver(Esquema), defaultValues: guardado, mode: "onChange" });
  const { formState, control, watch, setValue, handleSubmit, reset } = form;
  const activo = watch("activo");
  const solicitudPermitir = watch("solicitudPermitir");
  const solicitudListado = watch("solicitudListado");
  const { isDirty, errors, isSubmitting } = formState;

  // Tras guardar, el servidor devuelve la configuración nueva: esa pasa a ser la base.
  useEffect(() => {
    const nueva = aValores(inicial);
    setGuardado(nueva);
    reset(nueva);
  }, [inicial, reset]);

  // Aviso del navegador al salir con cambios sin guardar
  useEffect(() => {
    if (!isDirty) return;
    const alSalir = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", alSalir);
    return () => window.removeEventListener("beforeunload", alSalir);
  }, [isDirty]);

  const errorActivo = Object.values(errors).find((e) => e?.message);
  const mensajeBarra = errorActivo?.message ?? (isDirty ? "Hay cambios sin guardar" : "");

  async function guardar(v: Valores) {
    const body = {
      nombre: v.nombre.trim(),
      pais: v.pais.trim(),
      localidad: v.localidad.trim(),
      version,
      territorios: v.activo
        ? {
            activo: true,
            config: {
              semaforo: { diasAviso: v.diasAviso, diasCaducado: v.diasCaducado },
              filtroDefecto: { estado: v.estado, zonaIds: v.zonaIds, orden: v.orden, dir: v.dir },
              maxPorPublicador: v.maxPorPublicador,
              solicitudes: {
                permitir: v.solicitudPermitir,
                listado: v.solicitudListado,
                zonaIds: v.solicitudZonaIds,
                limiteListado: v.solicitudLimite,
                asignacionAutomatica: v.solicitudListado && v.solicitudAsignacionAutomatica,
              },
            },
          }
        : { activo: false },
    };
    try {
      const r = await fetch(`${api}/configuracion`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        toast.error(j.error ?? `Error ${r.status}`);
        return;
      }
      // Si el país, la localidad o el nombre cambian, la dirección de la congregación cambia también
      const slugActual = api.split("/").pop();
      if (typeof j.slug === "string" && j.slug !== slugActual) {
        toast.success("Configuración guardada. La dirección de la congregación ha cambiado.");
        router.replace(`/congregacion/${j.slug}/configuracion`);
        return;
      }
      toast.success("Configuración guardada.");
      setGuardado(v);
      reset(v);
      router.refresh();
    } catch {
      toast.error("No se pudo conectar con el servidor");
    }
  }

  function descartar() {
    reset(guardado);
  }

  return (
    <form onSubmit={handleSubmit(guardar)} className="grid gap-4">
      <Card>
        <CardHeader>
          <CardTitle>Configuración de la congregación</CardTitle>
        </CardHeader>
        <CardContent>
          {!editarIdentidad && (
            <p className="mb-4 text-sm text-muted-foreground">Solo un administrador del sistema puede modificar el nombre de la congregación, el país y la localidad.</p>
          )}
          <Controller
            name="nombre"
            control={control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="congregacion-nombre">Nombre de la congregación</FieldLabel>
                <Input id="congregacion-nombre" disabled={!editarIdentidad} className="h-11" maxLength={120} value={field.value} onChange={field.onChange} onBlur={field.onBlur} name={field.name} ref={field.ref} />
                {fieldState.error && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
          />
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Controller
              name="pais"
              control={control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="congregacion-pais">País</FieldLabel>
                  <Input id="congregacion-pais" disabled={!editarIdentidad} className="h-11" maxLength={80} value={field.value} onChange={field.onChange} onBlur={field.onBlur} name={field.name} ref={field.ref} />
                  {fieldState.error && <FieldError errors={[fieldState.error]} />}
                </Field>
              )}
            />
            <Controller
              name="localidad"
              control={control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="congregacion-localidad">Localidad</FieldLabel>
                  <Input id="congregacion-localidad" disabled={!editarIdentidad} className="h-11" maxLength={80} value={field.value} onChange={field.onChange} onBlur={field.onBlur} name={field.name} ref={field.ref} />
                  {fieldState.error && <FieldError errors={[fieldState.error]} />}
                </Field>
              )}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Complementos</CardTitle>
          <CardDescription>Activa solo lo que tu congregación necesita.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5">
          <section aria-labelledby="etiqueta-territorios" className="grid gap-5 rounded-lg border bg-muted/30 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p id="etiqueta-territorios" className="text-lg font-semibold">Territorios</p>
              <p className="text-sm text-muted-foreground">{activo ? "Activado" : "Desactivado"}</p>
            </div>
            <Switch
              aria-labelledby="etiqueta-territorios"
              checked={activo}
              onCheckedChange={() => setPideCambioActivo(true)}
              className="scale-125"
            />
          </div>

          {activo && (
            <>
              <FieldSet>
                <FieldLegend variant="label">Semáforo</FieldLegend>
                <FieldDescription>Días desde el inicio de la asignación.</FieldDescription>
                <FieldGroup className="gap-4 sm:grid sm:grid-cols-2">
                  <Controller
                    name="diasAviso"
                    control={control}
                    render={({ field, fieldState }) => (
                      <Field data-invalid={fieldState.invalid}>
                        <FieldLabel htmlFor="dias-aviso">Aviso (amarillo) desde</FieldLabel>
                        <Input id="dias-aviso" type="number" inputMode="numeric" min={1} max={3650} className="h-11" value={Number.isNaN(field.value) ? "" : field.value} onChange={(e) => field.onChange(Number(e.target.value))} onBlur={field.onBlur} name={field.name} ref={field.ref} />
                        <FieldDescription>días</FieldDescription>
                        {fieldState.error && <FieldError errors={[fieldState.error]} />}
                      </Field>
                    )}
                  />
                  <Controller
                    name="diasCaducado"
                    control={control}
                    render={({ field, fieldState }) => (
                      <Field data-invalid={fieldState.invalid}>
                        <FieldLabel htmlFor="dias-caducado">Caducado (rojo) desde</FieldLabel>
                        <Input id="dias-caducado" type="number" inputMode="numeric" min={1} max={3650} className="h-11" value={Number.isNaN(field.value) ? "" : field.value} onChange={(e) => field.onChange(Number(e.target.value))} onBlur={field.onBlur} name={field.name} ref={field.ref} />
                        <FieldDescription>días</FieldDescription>
                        {fieldState.error && <FieldError errors={[fieldState.error]} />}
                      </Field>
                    )}
                  />
                </FieldGroup>
              </FieldSet>

              <FieldSet>
                <FieldLegend variant="label">Filtro del listado por defecto</FieldLegend>
                <FieldDescription>Se aplica al abrir el listado de territorios sin filtros.</FieldDescription>
                <FieldGroup className="gap-4 sm:grid sm:grid-cols-2">
                  <Controller
                    name="estado"
                    control={control}
                    render={({ field }) => (
                      <Field>
                        <FieldLabel htmlFor="filtro-estado">Estado</FieldLabel>
                        <Select value={field.value} onValueChange={field.onChange}>
                          <SelectTrigger id="filtro-estado" className="h-11 w-full"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {ESTADOS.map((s) => <SelectItem key={s.valor} value={s.valor}>{s.texto}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </Field>
                    )}
                  />
                  <Controller
                    name="orden"
                    control={control}
                    render={({ field }) => (
                      <Field>
                        <FieldLabel htmlFor="filtro-orden">Ordenar por</FieldLabel>
                        <Select value={field.value} onValueChange={field.onChange}>
                          <SelectTrigger id="filtro-orden" className="h-11 w-full"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {ORDENES.map((o) => <SelectItem key={o.valor} value={o.valor}>{o.texto}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </Field>
                    )}
                  />
                  <Controller
                    name="dir"
                    control={control}
                    render={({ field }) => (
                      <Field>
                        <FieldLabel htmlFor="filtro-dir">Dirección</FieldLabel>
                        <Select value={field.value} onValueChange={field.onChange}>
                          <SelectTrigger id="filtro-dir" className="h-11 w-full"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="asc">Ascendente</SelectItem>
                            <SelectItem value="desc">Descendente</SelectItem>
                          </SelectContent>
                        </Select>
                      </Field>
                    )}
                  />
                </FieldGroup>
                <Controller
                  name="zonaIds"
                  control={control}
                  render={({ field }) => (
                    <Field>
                      <FieldLabel>Zonas</FieldLabel>
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                        {zonas.map((z) => {
                          const id = `filtro-zona-${z.id}`;
                          const marcada = field.value.includes(z.id);
                          return (
                            <Field key={z.id} orientation="horizontal">
                              <Checkbox
                                id={id}
                                checked={marcada}
                                onCheckedChange={(c) =>
                                  field.onChange(c === true ? [...field.value, z.id] : field.value.filter((x) => x !== z.id))
                                }
                              />
                              <FieldLabel htmlFor={id} className="font-normal">{z.nombre}</FieldLabel>
                            </Field>
                          );
                        })}
                      </div>
                    </Field>
                  )}
                />
              </FieldSet>

              <FieldSet>
                <FieldLegend variant="label">Límite por publicador</FieldLegend>
                <FieldDescription>
                  Máximo de territorios asignados a la vez. Si un publicador lo alcanza, no puede pedir más, y los colaboradores y administradores no pueden asignarle otro hasta que devuelva o cierre alguno. Vacío = sin límite.
                </FieldDescription>
                <Controller
                  name="maxPorPublicador"
                  control={control}
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel htmlFor="max-publicador">Máximo de territorios por publicador</FieldLabel>
                      <Input
                        id="max-publicador"
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={999}
                        className="h-11 sm:max-w-40"
                        value={field.value ?? ""}
                        onChange={(e) => field.onChange(e.target.value === "" ? null : Number(e.target.value))}
                        onBlur={field.onBlur}
                        name={field.name}
                        ref={field.ref}
                      />
                      {fieldState.error && <FieldError errors={[fieldState.error]} />}
                    </Field>
                  )}
                />
              </FieldSet>

              <FieldSet>
                <FieldLegend variant="label">Solicitud de territorios</FieldLegend>
                <FieldDescription>Permite a los publicadores pedir territorios desde Mis territorios.</FieldDescription>
                <Controller
                  name="solicitudPermitir"
                  control={control}
                  render={({ field }) => (
                    <Field orientation="horizontal">
                      <Switch id="solicitud-permitir" checked={field.value} onCheckedChange={field.onChange} />
                      <FieldLabel htmlFor="solicitud-permitir" className="font-normal">Permitir solicitud de territorios</FieldLabel>
                    </Field>
                  )}
                />
                {solicitudPermitir && (
                  <Anidado>
                    <Controller
                      name="solicitudListado"
                      control={control}
                      render={({ field }) => (
                        <Field orientation="horizontal">
                          <Switch id="solicitud-listado" checked={field.value} onCheckedChange={field.onChange} />
                          <div className="grid gap-1">
                            <FieldLabel htmlFor="solicitud-listado" className="font-normal">Permitir solicitud de territorios concretos</FieldLabel>
                            <FieldDescription>El publicador ve un listado de territorios libres y pide uno concreto.</FieldDescription>
                          </div>
                        </Field>
                      )}
                    />
                    {solicitudListado && (
                      <Anidado>
                        <Controller
                          name="solicitudAsignacionAutomatica"
                          control={control}
                          render={({ field }) => (
                            <Field orientation="horizontal">
                              <Switch id="solicitud-automatica" checked={field.value} onCheckedChange={field.onChange} />
                              <div className="grid gap-1">
                                <FieldLabel htmlFor="solicitud-automatica" className="font-normal">Asignar territorio automáticamente</FieldLabel>
                                <FieldDescription>Si está activo, pedir un territorio concreto lo asigna al instante, sin aprobación. Si está apagado, cada petición queda pendiente.</FieldDescription>
                              </div>
                            </Field>
                          )}
                        />
                        <Controller
                          name="solicitudZonaIds"
                          control={control}
                          render={({ field }) => (
                            <Field>
                              <FieldLabel>Zonas de las que se pueden pedir</FieldLabel>
                              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                                {zonas.map((z) => {
                                  const id = `solicitud-zona-${z.id}`;
                                  const marcada = field.value.includes(z.id);
                                  return (
                                    <Field key={z.id} orientation="horizontal">
                                      <Checkbox
                                        id={id}
                                        checked={marcada}
                                        onCheckedChange={(c) =>
                                          field.onChange(c === true ? [...field.value, z.id] : field.value.filter((x) => x !== z.id))
                                        }
                                      />
                                      <FieldLabel htmlFor={id} className="font-normal">{z.nombre}</FieldLabel>
                                    </Field>
                                  );
                                })}
                              </div>
                            </Field>
                          )}
                        />
                        <Controller
                          name="solicitudLimite"
                          control={control}
                          render={({ field, fieldState }) => (
                            <Field data-invalid={fieldState.invalid}>
                              <FieldLabel htmlFor="solicitud-limite">Territorios que muestra el listado</FieldLabel>
                              <Input
                                id="solicitud-limite"
                                type="number"
                                inputMode="numeric"
                                min={1}
                                max={500}
                                className="h-11 sm:max-w-40"
                                value={Number.isNaN(field.value) ? "" : field.value}
                                onChange={(e) => field.onChange(Number(e.target.value))}
                                onBlur={field.onBlur}
                                name={field.name}
                                ref={field.ref}
                              />
                              {fieldState.error && <FieldError errors={[fieldState.error]} />}
                            </Field>
                          )}
                        />
                      </Anidado>
                    )}
                  </Anidado>
                )}
              </FieldSet>
            </>
          )}
          </section>
        </CardContent>
      </Card>

      {/* Barra flotante de guardado: visible siempre al pie de la pantalla, también en móvil */}
      <div role="region" aria-label="Guardar configuración" className="fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 px-4 py-3 shadow-[0_-4px_14px_rgba(15,23,42,0.12)] backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-end gap-3">
          <p className={cn("mr-auto min-w-0 flex-1 truncate text-sm", errorActivo ? "text-destructive" : "text-muted-foreground")} aria-live="polite">
            {mensajeBarra}
          </p>
          <Button type="button" variant="outline" className="h-11" onClick={descartar} disabled={!isDirty || isSubmitting}>
            Descartar
          </Button>
          <Button type="submit" className="h-11 min-w-28" disabled={!isDirty || isSubmitting || !!errorActivo}>
            {isSubmitting ? "Guardando…" : "Guardar"}
          </Button>
        </div>
      </div>

      <AlertDialog open={pideCambioActivo} onOpenChange={setPideCambioActivo}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{activo ? "Desactivar Territorios" : "Activar Territorios"}</AlertDialogTitle>
            <AlertDialogDescription>
              {activo
                ? "Al guardar, Territorios se oculta por completo: listado, historial, zonas, solicitudes y Mis territorios. Los datos no se borran."
                : "Al guardar, Territorios vuelve a mostrarse con sus datos."}
              <span className="block pt-2">El cambio se aplica al pulsar Guardar.</span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => setValue("activo", !activo, { shouldDirty: true, shouldValidate: true })}>
              {activo ? "Desactivar" : "Activar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </form>
  );
}
