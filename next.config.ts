import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Reutilizar brevemente las pantallas visitadas y precargadas en esta pestaña.
  experimental: { staleTimes: { dynamic: 20, static: 30 } },
  devIndicators: false,
  serverExternalPackages: ["pdfkit"],
};

export default nextConfig;
