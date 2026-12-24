"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { ChevronDown, Menu } from "lucide-react";
import { Collapsible } from "radix-ui";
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
  const [territoriosAbierto, setTerritoriosAbierto] = useState(false);
  const ruta = usePathname();
  const cerrar = () => setAbierto(false);
  const esActual = (href: string) => ruta === href || ruta.startsWith(`${href}/`);
  const hayActual = territorios.some((o) => esActual(o.href)) || enlaces.some((e) => esActual(e.href));

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-pizarra-900/95 text-white shadow-sm backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2.5">
        <Sheet open={abierto} onOpenChange={setAbierto}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="size-11 text-white hover:bg-white/10 hover:text-white lg:hidden" aria-label="Abrir menú">
              <Menu />
            </Button>
          </SheetTrigger>
          <SheetContent side="right" className="flex h-dvh w-screen max-w-none flex-col border-0 bg-pizarra-900 text-white sm:max-w-sm">
            <SheetHeader>
              <SheetTitle className="text-white">Menú</SheetTitle>
              <SheetDescription className="sr-only">Navegación de la aplicación</SheetDescription>
            </SheetHeader>
            <nav className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-4 pb-4" aria-label="Principal">
              {territorios.length > 0 && (
                <Collapsible.Root open={territoriosAbierto || hayActual} onOpenChange={setTerritoriosAbierto}>
                  <Collapsible.Trigger className="flex min-h-12 w-full items-center justify-between rounded-md px-3 text-left text-base hover:bg-white/10" aria-expanded={territoriosAbierto || hayActual}>
                    Territorios
                    <ChevronDown className="size-5 text-pizarra-200 transition-transform data-[state=open]:rotate-180" aria-hidden="true" />
                  </Collapsible.Trigger>
                  <Collapsible.Content className="flex flex-col gap-1 pl-4">
                    {territorios.map((o) => (
                      <Link key={o.href} href={o.href} onClick={cerrar} aria-current={esActual(o.href) ? "page" : undefined} className={cn("flex min-h-12 items-center rounded-md px-3 text-base hover:bg-white/10 hover:no-underline", esActual(o.href) && "bg-white/15 font-semibold")}>
                        {o.texto}
                      </Link>
                    ))}
                  </Collapsible.Content>
                </Collapsible.Root>
              )}
              {enlaces.map((e) => (
                <Link key={e.href} href={e.href} onClick={cerrar} aria-current={esActual(e.href) ? "page" : undefined} className={cn("flex min-h-12 items-center rounded-md px-3 text-base hover:bg-white/10 hover:no-underline", esActual(e.href) && "bg-white/15 font-semibold")}>
                  {e.texto}
                </Link>
              ))}
            </nav>
            <div className="flex shrink-0 flex-col gap-2 border-t border-white/10 px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-sm text-pizarra-200">{cuenta}</div>
          </SheetContent>
        </Sheet>

        <Link href={marca.href} className="ml-auto text-base lg:ml-0 font-bold text-white hover:no-underline">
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

      </div>
    </header>
  );
}
