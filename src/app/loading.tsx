export default function Loading() {
  return (
    <div role="status" className="space-y-6 motion-safe:animate-pulse">
      <span className="sr-only">Cargando sección…</span>
      <div className="h-8 w-48 rounded-lg bg-zinc-200" />
      <div className="surface space-y-6 p-6">
        {[80, 95, 70, 85, 65].map((width) => (
          <div key={width} className="h-5 rounded bg-zinc-100" style={{ width: width + "%" }} />
        ))}
      </div>
    </div>
  );
}
