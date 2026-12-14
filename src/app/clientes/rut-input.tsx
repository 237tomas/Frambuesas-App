"use client";

import { formatRut, rutPattern } from "@/lib/rut";
import type { ComponentProps } from "react";

type RutInputProps = Omit<ComponentProps<"input">, "onChange" | "type">;

export function RutInput({ defaultValue, ...props }: RutInputProps) {
  return (
    <input
      {...props}
      type="text"
      inputMode="text"
      autoCapitalize="characters"
      autoCorrect="off"
      spellCheck={false}
      autoComplete="off"
      pattern={rutPattern.source}
      title="Ingresa el RUT con su dígito verificador, por ejemplo 12.345.678-K"
      defaultValue={formatRut(String(defaultValue ?? ""))}
      onBlur={(event) => {
        event.currentTarget.value = formatRut(event.currentTarget.value);
      }}
    />
  );
}
