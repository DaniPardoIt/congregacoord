"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  navigationMenuTriggerStyle,
} from "@/components/ui/navigation-menu";
import { cn } from "@/lib/utils";

export type Enlace = { href: string; texto: string };

type Props = {
  marca: Enlace;
  /** Opciones del menú Territorios. Vacío: no se muestra el menú. */
  territorios: Enlace[];
  /** Enlaces directos de la cabecera. */
  enlaces: Enlace[];
  /** Usuario, contraseña y salir: lo renderiza el servidor. */
  cuenta: ReactNode;
};

const estiloEnlace = "bg-transparent text-white hover:bg-white/10 hover:text-white focus:bg-white/10 focus:text-white data-open:bg-white/10 data-open:hover:bg-white/10 data-open:focus:bg-white/10 data-popup-open:bg-white/10 data-popup-open:hover:bg-white/10";

/**
 * Cabecera de la aplicación. Móvil: marca y botón de menú que abre un panel lateral.
 * Escritorio (lg en adelante): barra con el menú Territorios desplegable y los enlaces.
 */
export function Navegacion({ marca, territorios, enlaces, cuenta }: Props) {
  const [abierto, setAbierto] = useState(false);
  const cerrar = () => setAbierto(false);

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-pizarra-900/95 text-white shadow-sm backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2.5">
        <Link href={marca.href} className="text-base font-bold text-white hover:no-underline">
          {marca.texto}
        </Link>

        <NavigationMenu viewport className="hidden min-w-0 lg:flex">
          <NavigationMenuList>
            {territorios.length > 0 && (
              <NavigationMenuItem>
                <NavigationMenuTrigger className={estiloEnlace}>Territorios</NavigationMenuTrigger>
                <NavigationMenuContent>
                  <ul className="grid w-56 gap-1 p-2">
                    {territorios.map((o) => (
                      <li key={o.href}>
                        <NavigationMenuLink asChild>
                          <Link href={o.href}>{o.texto}</Link>
                        </NavigationMenuLink>
                      </li>
                    ))}
                  </ul>
                </NavigationMenuContent>
              </NavigationMenuItem>
            )}
            {enlaces.map((e) => (
              <NavigationMenuItem key={e.href}>
                <NavigationMenuLink asChild className={cn(navigationMenuTriggerStyle(), estiloEnlace)}>
                  <Link href={e.href}>{e.texto}</Link>
                </NavigationMenuLink>
              </NavigationMenuItem>
            ))}
          </NavigationMenuList>
        </NavigationMenu>

        <div className="ml-auto hidden min-w-0 items-center gap-3 text-sm text-pizarra-200 lg:flex">{cuenta}</div>

        <Sheet open={abierto} onOpenChange={setAbierto}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="ml-auto size-11 text-white hover:bg-white/10 hover:text-white lg:hidden" aria-label="Abrir menú">
              <Menu />
            </Button>
          </SheetTrigger>
          <SheetContent side="right" className="w-[min(20rem,90vw)] border-0 bg-pizarra-900 text-white">
            <SheetHeader>
              <SheetTitle className="text-white">Menú</SheetTitle>
              <SheetDescription className="sr-only">Navegación de la aplicación</SheetDescription>
            </SheetHeader>
            <nav className="flex flex-col gap-1 px-4 pb-4" aria-label="Principal">
              {territorios.length > 0 && (
                <>
                  <p className="px-2 pt-2 text-xs font-semibold tracking-wide text-pizarra-200 uppercase">Territorios</p>
                  {territorios.map((o) => (
                    <Link key={o.href} href={o.href} onClick={cerrar} className="rounded-md px-3 py-3 text-base hover:bg-white/10 hover:no-underline">
                      {o.texto}
                    </Link>
                  ))}
                </>
              )}
              {enlaces.map((e) => (
                <Link key={e.href} href={e.href} onClick={cerrar} className="rounded-md px-3 py-3 text-base hover:bg-white/10 hover:no-underline">
                  {e.texto}
                </Link>
              ))}
            </nav>
            <div className="mt-auto flex flex-col gap-2 border-t border-white/10 px-4 py-4 text-sm text-pizarra-200">{cuenta}</div>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  );
}
