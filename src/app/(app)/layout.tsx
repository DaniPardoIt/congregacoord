// Envoltorio común: la comprobación de acceso está en cada layout de sección
// (congregación: src/app/(app)/congregacion/[slug]/layout.tsx; sistema: src/app/(app)/sistema/layout.tsx).
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
