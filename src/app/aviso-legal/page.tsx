import Link from "next/link";

export const metadata = { title: "Aviso legal · Congregacoor" };

export default function AvisoLegal() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-10 leading-relaxed">
      <p className="mb-6 text-sm">
        <Link href="/" className="underline underline-offset-4">← Volver</Link>
      </p>
      <h1 className="mb-2 text-2xl font-semibold">Aviso legal</h1>
      <p className="mb-8 rounded-md bg-naranja-100 p-3 text-sm text-pizarra-900">
        Texto provisional. Los datos entre corchetes deben completarse y revisarse antes de publicar la aplicación.
      </p>

      <h2 className="mt-6 mb-2 text-lg font-semibold">1. Titular</h2>
      <p>
        Esta aplicación la gestiona Dani Pardo, con domicilio en Albacete y
        correo de contacto danipardoit@gmail.com.
      </p>

      <h2 className="mt-6 mb-2 text-lg font-semibold">2. Objeto</h2>
      <p>
        Congregacoor es una herramienta para organizar el trabajo de territorios de una congregación: asignaciones,
        devoluciones e historial. Solo la usan personas dadas de alta por un administrador de su congregación.
      </p>

      <h2 className="mt-6 mb-2 text-lg font-semibold">3. Acceso y uso</h2>
      <p>
        El acceso se hace con una cuenta de Google autorizada previamente. Cada persona es responsable de su cuenta y de
        usar la aplicación solo para los fines de su congregación. Está prohibido intentar acceder a datos de otras
        congregaciones o manipular el funcionamiento del servicio.
      </p>

      <h2 className="mt-6 mb-2 text-lg font-semibold">4. Propiedad intelectual</h2>
      <p>
        El código, diseño y textos de la aplicación son propiedad de su titular o se usan con licencia. Los datos que la
        congregación introduce pertenecen a la congregación.
      </p>

      <h2 className="mt-6 mb-2 text-lg font-semibold">5. Responsabilidad</h2>
      <p>
        El titular procura que el servicio esté disponible y sea correcto, pero no garantiza la ausencia de interrupciones
        ni de errores. No se responde del uso que se haga de la información fuera de la aplicación.
      </p>

      <h2 className="mt-6 mb-2 text-lg font-semibold">6. Legislación aplicable</h2>
      <p>
        Este aviso se rige por la legislación española. Para cualquier conflicto serán competentes los juzgados y
        tribunales de Albacete.
      </p>

      <p className="mt-8 text-sm text-pizarra-200">
        Consulta también la <Link href="/privacidad" className="underline underline-offset-4">política de privacidad</Link>.
      </p>
    </main>
  );
}
