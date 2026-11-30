// 📁 RUTA: next.config.ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Imágenes: permite quality 75 (por defecto) y 95
  images: {
    qualities: [75, 95],
    // WebP/AVIF automáticos para las fotos del catálogo (las sirve /_next/image al tamaño justo)
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 2678400, // 31 días: cada foto se optimiza una sola vez
    // Orígenes de las fotos que se pueden optimizar (Vercel Blob y Google Drive/Fotos)
    remotePatterns: [
      { protocol: "https", hostname: "**.public.blob.vercel-storage.com" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
      { protocol: "https", hostname: "drive.google.com" },
    ],
  },

  // El inicio de la app es el login
  async redirects() {
    return [
      {
        source: "/",
        destination: "/login",
        permanent: false,
      },
    ];
  },

  // Videos y fotos de /public: el navegador los guarda 7 días y no los vuelve a descargar en cada visita.
  // Si cambias un video o foto, súbelo con otro nombre para que todos vean el nuevo de inmediato.
  async headers() {
    return [
      {
        source: "/:all*(mp4|webm|jpeg|jpg|png|webp|avif|gif|svg)",
        headers: [
          { key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" },
        ],
      },
    ];
  },

 

  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;