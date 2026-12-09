export default function SceneFallback({ what = "3D scene" }: { what?: string }) {
  return (
    <div className="absolute inset-0 grid place-items-center bg-[#070b1c] p-6 text-center" role="status">
      <p className="max-w-xs text-sm text-slate-300">
        The {what} needs WebGL, which isn&apos;t available here. Everything else still works: your pet keeps living on the server, and the buttons below stay active.
      </p>
    </div>
  );
}
