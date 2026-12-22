"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

// SOLO DESARROLLO: el servidor no monta esta barra fuera de desarrollo ni acepta la simulación.
type Persona = { id: number; nombre: string };
type Usuario = { id: number; nombre: string; rol: string; personaId: number | null };

const REAL = "real";
const NINGUNO = "none";
const ROLES = [
  { valor: "lector", texto: "Publicador" },
  { valor: "editor", texto: "Colaborador" },
  { valor: "admin", texto: "Administrador" },
  { valor: "superadmin", texto: "Superadministrador" },
];
const nombreDeRol = (rol: string) => ROLES.find((r) => r.valor === rol)?.texto ?? rol;

export function PanelSimulacion() {
  const router = useRouter();
  // Congregación de la URL (si estamos en una); la barra puede cambiarla con su propio selector
  const slugUrl = usePathname().match(/^\/congregacion\/([^/]+)/)?.[1] ?? null;
  const [slugSel, setSlugSel] = useState<string | null>(slugUrl);
  const [congregaciones, setCongregaciones] = useState<{ slug: string; nombre: string }[]>([]);
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [rolSel, setRolSel] = useState(REAL);
  const [personaSel, setPersonaSel] = useState(REAL);
  const [usuarioSel, setUsuarioSel] = useState(REAL);
  const [cargado, setCargado] = useState(false);
  const [pendiente, startTransition] = useTransition();

  // Al navegar a otra congregación, la barra sigue a la URL
  useEffect(() => {
    setSlugSel(slugUrl);
  }, [slugUrl]);

  useEffect(() => {
    fetch("/api/sistema/congregaciones")
      .then((r) => (r.ok ? r.json() : []))
      .then((d: { slug: string; nombre: string }[]) => setCongregaciones(d.map((c) => ({ slug: c.slug, nombre: c.nombre }))))
      .catch(() => setCongregaciones([]));
  }, []);

  // Listas (publicadores y usuarios) de la congregación elegida en la barra
  useEffect(() => {
    const url = `/api/dev/simulacion${slugSel ? `?slug=${encodeURIComponent(slugSel)}` : ""}`;
    fetch(url)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { personas: Persona[]; usuarios: Usuario[]; simulacion: { rol?: string; persona?: number | null } | null } | null) => {
        if (!d) {
          setPersonas([]);
          setUsuarios([]);
          return;
        }
        setPersonas(d.personas);
        setUsuarios(d.usuarios);
        if (d.simulacion?.rol) setRolSel(d.simulacion.rol);
        if (d.simulacion?.persona !== undefined) setPersonaSel(d.simulacion.persona === null ? NINGUNO : String(d.simulacion.persona));
      })
      .finally(() => setCargado(true));
  }, [slugSel]);

  async function aplicar(rol: string, persona: string) {
    setRolSel(rol);
    setPersonaSel(persona);
    const cuerpo: { rol?: string; persona?: number | null; slug?: string } = {};
    if (rol !== REAL) cuerpo.rol = rol;
    if (persona === NINGUNO) cuerpo.persona = null;
    else if (persona !== REAL) cuerpo.persona = Number(persona);
    const vacio = Object.keys(cuerpo).length === 0;
    if (!vacio && slugSel) cuerpo.slug = slugSel;
    await fetch("/api/dev/simulacion", {
      method: vacio ? "DELETE" : "POST",
      headers: { "content-type": "application/json" },
      body: vacio ? undefined : JSON.stringify(cuerpo),
    });
    startTransition(() => router.refresh());
  }

  // Elegir un usuario: adopta su rol y su publicador vinculado (ambos se pueden cambiar después)
  function elegirUsuario(valor: string) {
    setUsuarioSel(valor);
    if (valor === REAL) return aplicar(REAL, REAL);
    const u = usuarios.find((x) => String(x.id) === valor);
    if (!u) return;
    return aplicar(u.rol, u.personaId ? String(u.personaId) : NINGUNO);
  }

  const activa = rolSel !== REAL || personaSel !== REAL;
  const nombreRol = ROLES.find((r) => r.valor === rolSel)?.texto ?? "Superadministrador";
  const nombrePersona = personaSel === REAL ? null : personaSel === NINGUNO ? "sin publicador vinculado" : personas.find((p) => String(p.id) === personaSel)?.nombre;

  if (!cargado) return null;

  return (
    <div className={`border-b px-4 py-2 text-sm ${activa ? "bg-naranja-100 text-pizarra-900" : "bg-muted/50"}`}>
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3">
        <span className="font-medium">
          {activa ? `Estás viendo como ${nombreRol}${nombrePersona ? ` · publicador: ${nombrePersona}` : ""}` : "Ver como (solo desarrollo)"}
        </span>
        <Select value={slugSel ?? ""} onValueChange={(v) => setSlugSel(v)}>
          <SelectTrigger className="h-9 w-[12rem] bg-background" aria-label="Congregación">
            <SelectValue placeholder="Congregación" />
          </SelectTrigger>
          <SelectContent>
            {congregaciones.map((c) => (
              <SelectItem key={c.slug} value={c.slug}>{c.nombre}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {slugSel && slugSel !== slugUrl && (
          <Link href={`/congregacion/${slugSel}/territorios`} className="underline underline-offset-4">Abrir</Link>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <Select value={usuarioSel} onValueChange={elegirUsuario} disabled={pendiente || !slugSel}>
            <SelectTrigger className="h-9 w-[14rem] bg-background" aria-label="Usuario a simular">
              <SelectValue placeholder={slugSel ? "Usuario" : "Elige una congregación"} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={REAL}>Sin simular</SelectItem>
              {usuarios.map((u) => (
                <SelectItem key={u.id} value={String(u.id)}>{`${u.nombre} (${nombreDeRol(u.rol)})`}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={rolSel} onValueChange={(v) => { setUsuarioSel(REAL); aplicar(v, personaSel); }} disabled={pendiente}>
            <SelectTrigger className="h-9 w-[12rem] bg-background" aria-label="Rol a simular">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={REAL}>Mi rol (superadministrador)</SelectItem>
              {ROLES.map((r) => (
                <SelectItem key={r.valor} value={r.valor}>{r.texto}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={personaSel} onValueChange={(v) => { setUsuarioSel(REAL); aplicar(rolSel, v); }} disabled={pendiente}>
            <SelectTrigger className="h-9 w-[14rem] bg-background" aria-label="Publicador vinculado a simular">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={REAL}>Sin simular</SelectItem>
              <SelectItem value={NINGUNO}>Ninguno</SelectItem>
              {personas.map((p) => (
                <SelectItem key={p.id} value={String(p.id)}>{p.nombre}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {activa && (
          <Button type="button" variant="outline" size="sm" className="h-9" disabled={pendiente} onClick={() => { setUsuarioSel(REAL); aplicar(REAL, REAL); }}>
            Volver a superadministrador
          </Button>
        )}
      </div>
    </div>
  );
}
