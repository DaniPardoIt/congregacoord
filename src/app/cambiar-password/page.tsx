import Link from "next/link";
import { notFound } from "next/navigation";
import { passwordActivo } from "@/lib/acceso";
import { requerirSesion } from "@/lib/sesion";
import { ApiForm } from "@/components/ApiForm";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PASSWORD_MIN } from "@/lib/password";

export default async function CambiarPasswordPage() {
  const u = await requerirSesion({ permitirPasswordPendiente: true });
  if (!passwordActivo) notFound();
  return (
    <main className="grid min-h-dvh place-items-center bg-muted/40 p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-xl">Cambiar contraseña</CardTitle>
          <CardDescription>
            Al menos {PASSWORD_MIN} caracteres. Mejor una frase fácil de recordar que no uses en otros sitios. No puede contener tu email ni tu nombre. Después tendrás que volver a entrar.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          {u.debeCambiarPassword ? (
            <p className="text-sm">Antes de continuar tienes que elegir una contraseña nueva.</p>
          ) : (
            <Link href="/" className="text-sm underline-offset-4 hover:underline">← Volver</Link>
          )}
          <ApiForm
            url="/api/cuenta/password"
            boton="Cambiar contraseña"
            mensajeExito="Contraseña cambiada. Vuelve a entrar con la nueva."
            irA="/"
            campos={[
              { tipo: "password", nombre: "actual", etiqueta: "Contraseña actual", requerido: true, autoComplete: "current-password" },
              { tipo: "password", nombre: "nueva", etiqueta: "Nueva contraseña", requerido: true, minLength: PASSWORD_MIN, autoComplete: "new-password" },
              { tipo: "password", nombre: "repetir", etiqueta: "Repite la nueva contraseña", requerido: true, minLength: PASSWORD_MIN, autoComplete: "new-password" },
            ]}
          />
        </CardContent>
      </Card>
    </main>
  );
}
