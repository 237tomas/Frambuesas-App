"use client";

import { useState } from "react";

export function CampoContrasena() {
  const [visible, setVisible] = useState(true);

  return (
    <div className="grid gap-2">
      <label htmlFor="password" className="text-sm font-semibold text-zinc-800">
        Contraseña
      </label>
      <input
        id="password"
        name="password"
        type={visible ? "text" : "password"}
        autoComplete="current-password"
        autoCapitalize="none"
        spellCheck={false}
        className="h-12 rounded-2xl border border-zinc-300 bg-white px-4 text-base text-zinc-900 outline-none transition focus:border-zinc-500 focus:ring-4 focus:ring-zinc-100"
        required
      />
      <label className="inline-flex min-h-11 cursor-pointer items-center gap-3 justify-self-start text-sm font-medium text-zinc-700">
        <input
          type="checkbox"
          aria-controls="password"
          checked={visible}
          onChange={(event) => setVisible(event.currentTarget.checked)}
          className="size-5 shrink-0 accent-rose-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
        />
        Mostrar contraseña
      </label>
    </div>
  );
}
