export function DatosTransferencia({ valor }: { valor?: string | null }) {
  return (
    <label className="grid gap-2 text-sm font-medium text-zinc-800">
      Datos de transferencia
      <textarea
        name="datosTransferencia"
        rows={7}
        defaultValue={valor ?? ""}
        placeholder="Pega aquí los datos que recibiste por WhatsApp"
        autoComplete="off"
        spellCheck={false}
        className="min-w-0 resize-y rounded-xl border border-zinc-300 px-3 py-2 font-normal leading-6 outline-none"
      />
    </label>
  );
}
