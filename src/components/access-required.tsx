export function AccessRequired({ reason }: { reason: string }) {
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-3 px-4 text-center text-sm text-zinc-300">
      <h1 className="text-lg font-semibold text-white">Sign-in required</h1>
      <p>
        Open this app from <strong>Grok Build</strong> while signed in to Cursor with access to this private app.
      </p>
      <p className="text-xs text-zinc-500">Detail: {reason}</p>
    </div>
  );
}