# Territorios (MVP)

Aplicación web para gestionar territorios, zonas, publicadores y asignaciones, con semáforo de 90/120 días.
Un único proyecto **Next.js 16** (React + rutas API en Node) con **TypeScript**, **PostgreSQL** (Drizzle ORM)
y acceso con Google (**Auth.js**). Se ejecuta en local con `npm run dev` y se despliega en **Vercel**.

## Qué incluye

- **Complementos**: Territorios es un complemento que se activa o desactiva en **Configuración** (interruptor con confirmación).
  Con el complemento desactivado no se muestra nada de territorios: ninguna página ni ruta API, y los datos no se borran.
- **Territorios** (menú *Territorios*, con submenú Listado, Historial, Zonas, Solicitudes y Mis territorios): listado agrupado por zona con orden natural (A2 antes que A10), búsqueda por código, nombre o publicador,
  filtro por estado y por zonas (varias a la vez), y orden por cualquier columna. El listado aplica el filtro por defecto de la configuración cuando se abre sin parámetros.
  - Pestaña **Asignados (semáforo)**: del que lleva más días al que menos. Amarillo desde 90 días (Aviso), caducado en rojo desde 120
    (se cambian en Configuración, complemento Territorios).
  - Pestaña **Disponibles**: primero los nunca asignados y después del que se devolvió hace más tiempo.
- **Ficha de territorio**: asignar (el publicador se elige de la lista o se crea escribiendo su nombre), devolver,
  historial de asignaciones, corregir o borrar asignaciones, añadir asignaciones antiguas, editar datos,
  información adicional y marca "en revisión" (no se puede asignar).
- **Historial**: todas las asignaciones, con búsqueda y filtro por fechas (colaborador y superiores).
- **Mis territorios** (disponible con el complemento Territorios activo): cada publicador con usuario vinculado ve sus territorios asignados con su información, puede pedir un territorio libre o pedir la devolución de uno suyo. Las peticiones aparecen en **Solicitudes**, donde un colaborador o superior las aprueba (al aprobar, cambia la asignación) o las rechaza. Con el complemento Territorios desactivado, el publicador no ve nada de esto.
- **Publicadores** (personas que reciben territorios): alta, cambio de nombre, fusión de duplicados (pasa sus asignaciones al otro) y su historial.
  Cada publicador puede tener vinculado como mucho un usuario de la app (y viceversa), para quien también recibe territorios:
  se vincula desde la ficha del usuario o al darlo de alta, con un selector con búsqueda. Si escribes un nombre que no existe,
  el selector ofrece "Crear publicador"; el publicador se crea al guardar, no antes. Si ya existe un publicador con ese nombre, no se crea otro. Al fusionar, el vínculo pasa al publicador que queda (si ambos tienen usuario, hay que desvincular uno antes).
  Al eliminar un publicador, su usuario queda sin vincular; al eliminar un usuario, el publicador se conserva.
- **Zonas**: alta y, en la página propia de cada zona, resumen (asignados, aviso/caducado, disponibles), sus territorios,
  cambio de nombre y eliminación (solo si no tiene territorios).
- **Usuarios** (solo administradores): listado, alta, y página propia de cada usuario para cambiar nombre, rol y
  estado, o eliminarlo (el email se fija al darlo de alta y no se puede modificar) (Publicador, Colaborador, Administrador, Superadministrador).
- **Configuración** (solo administradores, antes *Ajustes*): nombre de la congregación y, por complemento, su configuración.
  Para Territorios: interruptor de activación, semáforo (días de Aviso y Caducado) y filtro del listado por defecto
  (estado, zonas, orden y dirección; el orden puede ser zona, código, nombre, estado, fecha, publicador o días, y los territorios sin días van siempre al final; el listado ya no tiene pestañas, el filtro de Estado es el único). En el listado se ordena pulsando la cabecera de cualquier columna, también en móvil. Todo se guarda con un único botón Guardar en la barra inferior.
- **Multi-congregación preparado**: todas las tablas llevan `congregacion_id` y cada usuario solo ve los datos de la suya.

Reglas de las asignaciones: como mucho una abierta por territorio, la fecha de fin no puede ser anterior al inicio
y no se pueden solapar (una puede empezar el mismo día que acaba la anterior).

Fuera de este MVP: importación del Word/PDF del S-13, exportación a Excel, registro de cambios, RGPD, PDFs y mapas.

## Requisitos

- Node.js 20.9 o superior (recomendado 22).
- Una base de datos PostgreSQL: Docker en local, o una gratuita en Neon o Supabase.

## Interfaz

- **Tailwind CSS v4** y **shadcn/ui** (estilo radix-nova, Lucide para iconos). Los componentes base están en `src/components/ui/`
  y se editan directamente en el proyecto.
- Para añadir un componente de shadcn: `npx shadcn@latest add nombre` (por ejemplo `npx shadcn@latest add tooltip`). La configuración está en `components.json`.
- **Diseño mobile first**: las tablas pasan a tarjetas en móvil (`src/components/TablaDatos.tsx`), los formularios se apilan
  y los controles miden al menos 44 px. El menú de la cabecera se abre desde un botón en móvil (`src/components/Navegacion.tsx`).
- Formularios con **react-hook-form** y **zod** (`src/components/ApiForm.tsx`, `src/components/FormularioConfiguracion.tsx`).
  Los avisos se muestran con **sonner**; las confirmaciones, con **AlertDialog**.
- Fechas con **date-fns** (`src/lib/util.ts`).
- Selector de publicador con búsqueda: **Popover + Command** de shadcn (`src/components/SelectorPersona.tsx`).

## Ejecutar en local

```bash
npm install
cp .env.example .env          # en Windows (PowerShell): copy .env.example .env
```

Edita `.env`:

- `DATABASE_URL`: si usas Docker deja el valor de ejemplo; si usas Neon/Supabase pega su cadena de conexión.
- `AUTH_SECRET`: genera uno con `npx auth secret` (o cualquier texto largo y aleatorio).
- `SEED_ADMIN_EMAIL`: la cuenta de Google del administrador que se creará.
- `AUTH_GOOGLE_ID` y `AUTH_GOOGLE_SECRET`: ver "Configurar Entrar con Google".

Arranca la base de datos (solo si usas Docker):

```bash
docker compose up -d
```

Crea las tablas y carga los datos iniciales, y arranca la app:

```bash
npm run db:setup      # = db:migrate + db:seed
npm run dev
```

Abre http://localhost:3000 y entra con la cuenta de Google de `SEED_ADMIN_EMAIL`.

### Configurar Entrar con Google

1. Abre [Google Cloud Console](https://console.cloud.google.com/auth/clients), crea un proyecto y completa la
   configuración inicial de la pantalla de consentimiento (nombre de la app y email de contacto, público *Externo*).
2. Crea un cliente OAuth de tipo **Aplicación web** con esta URI de redirección autorizada, exacta:
   `http://localhost:3000/api/auth/callback/google`
   Para producción añade también `https://TU-DOMINIO/api/auth/callback/google`.
3. Copia el ID de cliente y el secreto en `.env` (`AUTH_GOOGLE_ID` y `AUTH_GOOGLE_SECRET`). El secreto no se comparte ni se sube a git.
4. Mientras la app de Google esté "En pruebas", solo entran las cuentas añadidas como usuarios de prueba. Publícala antes de abrirla al resto.
5. Reinicia la app.

Solo entran los emails dados de alta en **Usuarios**. Mientras falten las claves, en desarrollo
(`npm run dev`) se puede entrar con email y contraseña; en producción ese acceso no existe.

### Comandos

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Servidor de desarrollo |
| `npm run build` / `npm start` | Compilar y arrancar en modo producción |
| `npm run db:migrate` | Aplica las migraciones de `drizzle/` |
| `npm run db:seed` | Carga los datos iniciales (solo si la base está vacía) |
| `npm run db:seed -- --reset` | **Borra todo** y vuelve a cargar los datos iniciales |
| `npm run db:generate` | Genera una migración nueva tras cambiar `src/db/schema.ts` |
| `npm run lint` | Comprobación de tipos (TypeScript) |

## Datos iniciales (seed)

`scripts/seed.ts` lee `data/s13-2026-filas.json` (S-13 del año de servicio 2026/2027) y crea:

- la congregación y el primer administrador,
- 12 zonas, 200 territorios y una asignación por territorio (108 abiertas, 92 cerradas),
- 59 personas, aplicando las fusiones de nombres decididas el 17/12/2026 (tabla `ALIAS` del script;
  las variantes que solo cambian tildes o mayúsculas se unen solas),
- los nombres de los pueblos (P1 Alborea … P13 Valdeganga) y las notas de B3 (queda **en revisión**), D7 y D8,
- la "última fecha en que se completó" como `ultima_completada_previa` cuando es anterior a la asignación.

Fechas corregidas al importar (lo indica la información adicional del territorio, para revisarlas en la app):

- **J11**: inicio 25/09/25 → 25/09/26.
- **P5**: inicio 01/08/26 → 01/06/26 (el fin 24/06/26 era anterior al inicio).
- **A7**: la "última completada" ilegible (`05/01/2`) se ignora; no afecta porque tiene una asignación posterior.

## Desplegar en Vercel

1. **Base de datos**: crea un proyecto gratuito en [Neon](https://neon.tech) (o Supabase) y copia la cadena de conexión.
   En Neon usa la conexión *pooled* (host con `-pooler`) y deja `?sslmode=require`.
   También puedes añadir Neon desde el *Marketplace* de Vercel, que rellena `DATABASE_URL` por ti.
2. **Crea las tablas y carga los datos** desde tu PC, apuntando a esa base:
   ```bash
   # PowerShell
   $env:DATABASE_URL="postgresql://...neon.tech/neondb?sslmode=require"; npm run db:setup
   # bash
   DATABASE_URL="postgresql://...neon.tech/neondb?sslmode=require" npm run db:setup
   ```
3. **Sube el código** a un repositorio de GitHub (o usa `npx vercel` desde la carpeta) e impórtalo en Vercel.
   No hace falta cambiar nada: Vercel detecta Next.js.
4. En *Settings → Environment Variables* añade `DATABASE_URL`, `AUTH_SECRET` (uno nuevo, distinto del de local),
   `AUTH_GOOGLE_ID` y `AUTH_GOOGLE_SECRET`.
5. Despliega. Entra con la cuenta de Google del administrador.

**Variables de entorno en Vercel.**
- Definir: `DATABASE_URL` (Supabase o Neon, conexión con TLS), `AUTH_SECRET` (nuevo), `AUTH_URL` (la URL https del dominio, p. ej. https://territorios.tu-dominio.es), `AUTH_GOOGLE_ID` y `AUTH_GOOGLE_SECRET`.
- NO definir: `TERRITORIOS_DESARROLLO` (activa el simulador "Ver como", /api/dev y el login con contraseña), `SEED_ADMIN_PASSWORD` ni el resto de `SEED_*`, ni `TERRITORIOS_CONFIANZA_PROXY`. Vercel ya define `NODE_ENV=production` y `VERCEL=1`.

**Límites de intentos de inicio de sesión.** Los contadores viven en la memoria de cada instancia. En Vercel cada instancia serverless tiene los suyos, así que el límite por IP no es compartido entre instancias, y el de cuenta sí se guarda en la base de datos. Compartir el límite por IP exige una tabla nueva (migración), que hay que aprobar antes. En Vercel la IP se lee de X-Forwarded-For, que la plataforma sobrescribe (documentación de Vercel); fuera de Vercel no se confía en esa cabecera salvo que `TERRITORIOS_CONFIANZA_PROXY=1` y un proxy propio la sobrescriba.

Cuando cambies el esquema: `npm run db:generate`, revisa el SQL de `drizzle/` y aplica `npm run db:migrate`
contra la base de producción antes de desplegar.

## Seguridad

- Acceso: con Google (Auth.js, PKCE y `state`). Solo entran emails verificados y dados de alta por un administrador; en el primer acceso la cuenta queda vinculada al identificador de Google.
- Sesiones: se revalidan contra la base de datos en cada petición (desactivar un usuario corta su acceso al instante). Caducan tras 7 días sin uso.
- Contraseña: solo en desarrollo y sin claves de Google. 5 fallos bloquean la cuenta 15 minutos y 20 fallos bloquean la IP.
- API: entradas validadas con zod (`src/lib/esquemas.ts`), solo JSON, máximo 32 KB, y comprobación de origen contra CSRF (`src/proxy.ts`).
- Cabeceras: CSP con nonce, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy y HSTS en producción (`next.config.ts`).
- Producción: usa `npm run build && npm start` detrás de un proxy inverso con HTTPS (nunca `npm run dev` abierto a internet), fija `AUTH_URL`, un `AUTH_SECRET` propio y una contraseña fuerte de base de datos.

Detalle completo en `INFORME-SEGURIDAD.md`.

## Estructura

```
src/
  auth.ts                 Auth.js (email + contraseña, sesión JWT)
  db/schema.ts            Tablas (Drizzle)
  db/index.ts             Conexión a PostgreSQL
  lib/complementos.ts     Configuración de la congregación (JSON en congregacion.configuracion): registro de complementos,
                          lectura tolerante con valores por defecto y guardado con comprobación de versión
  lib/territorios.ts      Estado, fecha/persona de referencia y semáforo de cada territorio
  lib/asignaciones.ts     Validación de solapes y búsqueda/alta de personas por nombre
  lib/sesion.ts           Usuario actual y permisos por rol
  app/login               Inicio de sesión
  app/(app)/...           Páginas: publicadores (ruta /personas), usuarios, configuración (/configuracion)
                          y territorios (/territorios: listado, /territorios/historial, /territorios/zonas,
                          /territorios/solicitudes, /territorios/mis-territorios, /territorios/[id])
  app/api/...             Rutas API (JSON) que usan los formularios; /api/configuracion (PUT) guarda nombre, activación y configuración de Territorios
  components/             Formulario genérico, semáforo, menú Territorios, interruptor y configuración de Territorios
scripts/                  migrate.ts y seed.ts
drizzle/                  Migraciones SQL
data/                     Datos del S-13
```

### Permisos

| Rol | Puede |
| --- | --- |
| Publicador | Mis territorios (si está activado): sus territorios, pedir territorios libres y devolver los suyos. Publicadores. Sin acceso al listado general de territorios, historial ni zonas |
| Colaborador | Además ver el listado de territorios, historial, zonas, asignar, devolver, corregir el historial y aprobar las solicitudes de Mis territorios |
| Administrador | Además crear, modificar y eliminar territorios (incluido su nombre), zonas y publicadores; configuración de la congregación, activar complementos y su semáforo y filtro; y usuarios (crear, modificar, eliminar). Solo el superadministrador da, quita o modifica el rol de administrador. Nadie se elimina ni desactiva a sí mismo, y debe quedar al menos un administrador activo |
| Superadministrador | Todo lo anterior, y gestionar administradores. No se puede eliminar ni desactivar desde la app |
