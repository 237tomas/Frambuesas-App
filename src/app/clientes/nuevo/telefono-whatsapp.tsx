"use client";

export function TelefonoWhatsapp() {
  return (
    <div className="relative text-base text-zinc-900">
      <span
        id="prefijo-whatsapp"
        className="pointer-events-none absolute inset-y-0 left-3 z-10 flex items-center font-medium"
      >
        +569
      </span>
      <input
        id="telefonoWhatsapp"
        name="telefonoWhatsapp"
        type="tel"
        inputMode="numeric"
        autoComplete="off"
        aria-describedby="prefijo-whatsapp"
        placeholder="12345678"
        title="Ingresa los 8 dígitos después de +569"
        pattern="[0-9]{8}"
        maxLength={8}
        required
        className="h-11 w-full rounded-xl border border-zinc-300 pl-16 pr-3 placeholder:text-zinc-400 outline-none transition"
        onInput={({ currentTarget }) => {
          currentTarget.value = currentTarget.value.replace(/\D/g, "");
        }}
        onPaste={(event) => {
          const input = event.currentTarget;
          const numero = event.clipboardData.getData("text").replace(/[\s()-]/g, "");
          const completo = /^(?:\+?56)?9([0-9]{8})$/.exec(numero);
          event.preventDefault();
          if (completo) {
            input.value = completo[1];
          } else if (/^[0-9]{1,8}$/.test(numero)) {
            const inicio = input.selectionStart ?? 0;
            const fin = input.selectionEnd ?? inicio;
            if (input.value.length - (fin - inicio) + numero.length <= 8) {
              input.setRangeText(numero, inicio, fin, "end");
            }
          }
        }}
      />
    </div>
  );
}
