import Link from "next/link";

export const metadata = { title: "Política de privacidad · Congregacoor" };

export default function Privacidad() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-10 leading-relaxed">
      <p className="mb-6 text-sm">
        <Link href="/" className="underline underline-offset-4">← Volver</Link>
      </p>
      <h1 className="mb-2 text-2xl font-semibold">Política de privacidad</h1>
      <p className="mb-8 rounded-md bg-naranja-100 p-3 text-sm text-pizarra-900">
        Texto provisional. Los datos entre corchetes deben completarse y revisarse antes de publicar la aplicación.
      </p>

      <h2 className="mt-6 mb-2 text-lg font-semibold">1. Responsable del tratamiento</h2>
      <p>
        Dani Pardo, con domicilio en Albacete y correo danipardoit@gmail.com.
      </p>

      <h2 className="mt-6 mb-2 text-lg font-semibold">2. Datos que tratamos</h2>
      <ul className="list-disc space-y-1 pl-6">
        <li>Datos de la cuenta: nombre, correo electrónico, rol dentro de la congregación y, si entras con Google, un identificador de tu cuenta de Google.</li>
        <li>Datos de publicadores que la congregación registra: nombre y los datos que el administrador decida incluir.</li>
        <li>Asignaciones de territorios, devoluciones e historial de uso de los territorios.</li>
        <li>Registros de seguridad: intentos de acceso, con la dirección IP y el motivo de los bloqueos.</li>
      </ul>

      <h2 className="mt-6 mb-2 text-lg font-semibold">3. Finalidad</h2>
      <p>
        Usamos estos datos para permitir el acceso a la aplicación, organizar los territorios de la congregación, mantener
        el historial de asignaciones y proteger la cuenta y el servicio frente a accesos no autorizados.
      </p>

      <h2 className="mt-6 mb-2 text-lg font-semibold">4. Base jurídica</h2>
      <p>Consentimiento de cada persona para la correcta gestión de sus responsabilidades en la organización.</p>

      <h2 className="mt-6 mb-2 text-lg font-semibold">5. Conservación</h2>
      <p>
        Los datos se conservan mientras la persona esté dada de alta y, después, durante 120 días. Los registros de
        seguridad se conservan durante 365 días.
      </p>

      <h2 className="mt-6 mb-2 text-lg font-semibold">6. Destinatarios</h2>
      <p>
        Google trata los datos necesarios para el inicio de sesión. El alojamiento de la aplicación lo presta Vercel y Supabase. No se ceden datos a otras entidades salvo obligación legal.
      </p>

      <h2 className="mt-6 mb-2 text-lg font-semibold">7. Tus derechos</h2>
      <p>
        Puedes pedir acceder a tus datos, corregirlos, suprimirlos, limitar su tratamiento u oponerte a él, escribiendo a
        danipardoit@gmail.com. Si consideras que no tratamos tus datos correctamente, puedes reclamar ante la Agencia
        Española de Protección de Datos (www.aepd.es).
      </p>

      <h2 className="mt-6 mb-2 text-lg font-semibold">8. Seguridad</h2>
      <p>
        La aplicación usa conexión cifrada, control de acceso por congregación y roles, y limita los intentos de acceso.
        Ningún sistema es completamente seguro, así que si detectas un problema, avisa a danipardoit@gmail.com.
      </p>

      <h2 className="mt-6 mb-2 text-lg font-semibold">9. Cambios</h2>
      <p>Si esta política cambia, se publicará la versión nueva en esta página con la fecha de actualización: 2026/12/21.</p>

      <p className="mt-8 text-sm text-pizarra-200">
        Consulta también el <Link href="/aviso-legal" className="underline underline-offset-4">aviso legal</Link>.
      </p>
    </main>
  );
}
