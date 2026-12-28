import { Pencil } from "lucide-react";
import Link from "next/link";

export function EnlaceEditar({ id }: { id: string }) {
  return (
    <Link href={`/comprobantes/${id}/editar`} prefetch={false}
      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-zinc-300 px-3 text-xs font-semibold text-zinc-800 hover:bg-zinc-50">
      <Pencil size={15} aria-hidden /> Editar
    </Link>
  );
}
