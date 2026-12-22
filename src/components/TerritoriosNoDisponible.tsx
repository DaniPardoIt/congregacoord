import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

/** Pantalla de Territorios cuando el complemento está desactivado en la configuración. Válida para cualquier rol. */
export function TerritoriosNoDisponible() {
  return (
    <Card className="mx-auto max-w-lg">
      <CardHeader>
        <CardTitle>Territorios no está disponible</CardTitle>
        <CardDescription>
          El complemento Territorios está desactivado en la configuración de la congregación. Un administrador puede volver a activarlo desde Configuración.
        </CardDescription>
      </CardHeader>
    </Card>
  );
}
