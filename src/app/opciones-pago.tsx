import { Banknote, CalendarDays, Check, Landmark, Wallet } from "lucide-react";
import type { MetodoPago } from "@/generated/prisma/enums";
import { medios } from "@/lib/estado-pago";

function Opcion({ titulo, activa, elegir, icono: Icono }: {
  titulo: string;
  activa: boolean;
  elegir: () => void;
  icono: typeof Wallet;
}) {
  return (
    <button type="button" aria-pressed={activa} onClick={elegir}
      className="flex min-h-14 flex-wrap items-center justify-center gap-1.5 rounded-xl border border-zinc-200 p-2 text-sm font-semibold text-zinc-700 hover:border-rose-300 aria-pressed:border-rose-600 aria-pressed:bg-rose-50 aria-pressed:text-rose-700">
      {activa ? <Check size={17} /> : <Icono size={17} />} {titulo}
    </button>
  );
}

export function MomentoPago({ inmediato, cambiar }: {
  inmediato: boolean;
  cambiar: (valor: boolean) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <Opcion titulo="Pago inmediato" icono={Wallet} activa={inmediato} elegir={() => cambiar(true)} />
      <Opcion titulo="Pago el sábado" icono={CalendarDays} activa={!inmediato} elegir={() => cambiar(false)} />
    </div>
  );
}

export function MedioPago({ metodo, cambiar }: {
  metodo: MetodoPago | null;
  cambiar: (valor: MetodoPago) => void;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 font-semibold">Medio de pago</legend>
      <div className="grid grid-cols-2 gap-2">
        <Opcion titulo={medios.EFECTIVO} icono={Banknote} activa={metodo === "EFECTIVO"} elegir={() => cambiar("EFECTIVO")} />
        <Opcion titulo={medios.TRANSFERENCIA} icono={Landmark} activa={metodo === "TRANSFERENCIA"} elegir={() => cambiar("TRANSFERENCIA")} />
      </div>
    </fieldset>
  );
}
