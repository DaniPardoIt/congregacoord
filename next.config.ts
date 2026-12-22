import type { NextConfig } from "next";

const esProduccion = process.env.NODE_ENV === "production";

/** Cabeceras de seguridad para todas las respuestas (la CSP de las páginas se pone en src/proxy.ts). */
const cabecerasSeguridad = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
  // HSTS solo en producción (requiere HTTPS). Cuando todo funcione, puedes añadir "; preload".
  ...(esProduccion ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }] : []),
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: cabecerasSeguridad },
      {
        // API: cabeceras de seguridad, excepto el plano del territorio (archivo/route.ts pone sus propias cabeceras)
        source: "/api/:path((?!congregacion/[^/]+/territorios/[^/]+/archivo$).*)",
        headers: [
          { key: "Content-Security-Policy", value: "default-src 'none'; frame-ancestors 'none'" },
          { key: "Cache-Control", value: "no-store" },
        ],
      },
    ];
  },
};

export default nextConfig;
