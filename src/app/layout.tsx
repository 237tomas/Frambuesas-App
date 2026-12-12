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
  title: {
    default: "Frambuesas App",
    template: "%s · Frambuesas App",
  },
  description:
    "Gestión de clientes y comprobantes de venta de frambuesas.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <Navigation>{children}</Navigation>
        <Suspense fallback={null}>
          <ChatbotGate />
        </Suspense>
      </body>
    </html>
  );
}
