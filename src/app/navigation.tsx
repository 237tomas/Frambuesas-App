"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import {
  Banknote,
  SunMoon,
  Check,
  LayoutDashboard,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  ReceiptText,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import { cerrarSesion } from "./logout/actions";

const links = {
  home: ["/", "Inicio", LayoutDashboard],
  purchase: ["/compras", "Nueva compra", Plus],
  receipts: ["/comprobantes", "Comprobantes", ReceiptText],
  clients: ["/clientes", "Clientes", Users],
  add: ["/clientes/nuevo", "Nuevo cliente", UserPlus],
  payments: ["/clientes/pagos", "Pagos a clientes", Banknote],
  cash: ["/flujo-caja", "Flujo de caja", Wallet],
} as const;

function Brand({ demo }: { demo: boolean }) {
  return (
    <Link className="brand" href="/" aria-label={demo ? "TuttifrutApp Demo" : "TuttifrutApp"}>
      <svg width="34" height="38" viewBox="0 0 36 40" aria-hidden="true">
        <path
          fill="#258662"
          d="M18 11Q7 12 6 2Q16 1 18 11M18 11Q19 0 31 1Q29 11 18 11"
        />
        <g fill="#dc164e" stroke="white" strokeWidth="1.3">
          <circle cx="9" cy="16" r="6.4" />
          <circle cx="27" cy="16" r="6.4" />
          <circle cx="18" cy="15" r="6.4" />
          <circle cx="12" cy="25" r="6.7" />
          <circle cx="24" cy="25" r="6.7" />
          <circle cx="18" cy="33" r="6" />
        </g>
      </svg>
      <span>
        Tuttifrut<b>App</b>
        {demo && <small className="block text-center text-[10px] font-bold tracking-widest text-amber-600">DEMO</small>}
      </span>
    </Link>
  );
}

function Logout() {
  return (
    <form action={cerrarSesion}>
      <button title="Cerrar sesión" aria-label="Cerrar sesión">
        <LogOut size={19} />
        <span>Cerrar sesión</span>
      </button>
    </form>
  );
}

function NavigationProgress() {
  const { pending } = useLinkStatus();
  return pending ? <i className="navigation-progress" aria-hidden="true" /> : null;
}

export function Navigation({ children, demo }: { children: ReactNode; demo: boolean }) {
  const path = usePathname();
  const router = useRouter();
  const themeDialog = useRef<HTMLDialogElement>(null);
  const [tema, setTema] = useState("system");
  const [small, setSmall] = useState(false);
  if (
    !Object.values(links).some(([href]) => path === href) &&
    !path.startsWith("/clientes/") &&
    path !== "/flujo-caja/ventas"
  )
    return children;

  const botonTema = (
    <button type="button" title="Cambiar tema" aria-label="Cambiar tema" aria-haspopup="dialog"
      onClick={() => {
        setTema(document.documentElement.dataset.preference ?? "system");
        themeDialog.current?.showModal();
      }}>
      <SunMoon size={20} />
      <span>Tema</span>
    </button>
  );

  function item(key: keyof typeof links, mobile = false) {
    const [href, label, Icon] = links[key];
    const active =
      path === href ||
      (key === "cash" && path === "/flujo-caja/ventas") ||
      (key === "clients" &&
        path.startsWith("/clientes/") &&
        (mobile || (path !== links.add[0] && path !== links.payments[0])));
    const preload = () => {
      if (path !== href) router.prefetch(href);
    };
    return (
      <Link
        href={href}
        onMouseEnter={preload}
        onFocus={preload}
        onTouchStart={preload}
        aria-current={active ? "page" : undefined}
        aria-label={label}
        title={label}
        className={key === "purchase" ? "purchase" : undefined}
      >
        <NavigationProgress />
        <Icon size={20} strokeWidth={1.8} />
        <span>
          {mobile && key === "purchase"
            ? "Compra"
            : mobile && key === "cash"
              ? "Caja"
              : label}
        </span>
      </Link>
    );
  }
  return (
    <div className={small ? "crm compact" : "crm"}>
      <aside className="rail">
        <Brand demo={demo} />
        <nav aria-label="Principal">
          {item("purchase")}
          <p>General</p>
          {item("home")}
          {item("receipts")}
          <p>Clientes</p>
          {item("clients")}
          {item("add")}
          {item("payments")}
          <p>Finanzas</p>
          {item("cash")}
        </nav>
        <footer>
          {botonTema}
          <button
            aria-expanded={!small}
            title={small ? "Expandir menú" : "Contraer menú"}
            onClick={() => setSmall(!small)}
          >
            {small ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}
            <span>Contraer menú</span>
          </button>
          <Logout />
        </footer>
      </aside>
      <header className="mobile-top">
        <Brand demo={demo} />
        <div className="flex items-center">
          {botonTema}
          <Logout />
        </div>
      </header>
      <dialog ref={themeDialog} aria-label="Cambiar tema"
        className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-xs rounded-2xl bg-white p-5 text-zinc-900 shadow-xl backdrop:bg-zinc-950/45">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold">Tema</h2>
          <button type="button" className="min-h-11 px-2 text-rose-700" onClick={() => themeDialog.current?.close()}>Cerrar</button>
        </div>
        {Object.entries({ light: "Claro", dark: "Oscuro", system: "Sistema" }).map(([modo, nombre]) => (
          <button key={modo} type="button" aria-pressed={tema === modo}
            className="flex min-h-12 w-full items-center justify-between rounded-xl px-3 font-medium hover:bg-zinc-100 aria-pressed:bg-rose-50"
            onClick={() => {
              document.documentElement.dataset.preference = modo;
              window.dispatchEvent(new Event("tema"));
              try {
                localStorage.setItem("tema", modo);
              } catch {
                // El tema se aplica a la pestaña aunque el navegador bloquee el almacenamiento.
              }
              themeDialog.current?.close();
            }}>
            {nombre}
            {tema === modo && <Check size={18} aria-hidden="true" />}
          </button>
        ))}
      </dialog>
      <nav className="dock" aria-label="Principal">
        {item("home", true)}
        {item("receipts", true)}
        {item("purchase", true)}
        {item("clients", true)}
        {item("cash", true)}
      </nav>
      <div className="workspace">{children}</div>
    </div>
  );
}
