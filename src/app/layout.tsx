import { isDemo } from "@/lib/demo";
import { Suspense } from "react";
import { Navigation } from "./navigation";
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ChatbotGate } from "@/app/chatbot/chatbot-gate";
import "./globals.css";
import "./crm.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  applicationName: "TuttifrutApp",
  appleWebApp: { title: "TuttifrutApp", capable: false },
  title: {
    default: isDemo ? "TuttifrutApp · Demo" : "TuttifrutApp",
    template: isDemo ? "%s · TuttifrutApp · Demo" : "%s · TuttifrutApp",
  },
  description:
    "Gestión de clientes y comprobantes de compra de frutas.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: `
          (() => {
            const root = document.documentElement;
            const media = matchMedia("(prefers-color-scheme: dark)");
            function applyTheme() {
              const mode = root.dataset.preference;
              root.dataset.theme = mode === "system" ? (media.matches ? "dark" : "light") : mode;
            }
            function loadTheme() {
              let mode;
              try { mode = localStorage.getItem("tema"); } catch {}
              root.dataset.preference = mode === "dark" || mode === "light" ? mode : "system";
              applyTheme();
            }
            loadTheme();
            media.addEventListener("change", applyTheme);
            window.addEventListener("storage", event => {
              if (event.key === "tema" || event.key === null) loadTheme();
            });
            window.addEventListener("tema", applyTheme);
          })();
        ` }} />
      </head>
      <body className="min-h-full flex flex-col">
        <Navigation demo={isDemo}>{children}</Navigation>
        <Suspense fallback={null}>
          {!isDemo && <ChatbotGate />}
        </Suspense>
      </body>
    </html>
  );
}
