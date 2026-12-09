import Logo from "./Logo";

export default function Footer() {
  return (
    <footer className="border-t border-white/5 py-10">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-sm text-slate-400 sm:flex-row">
        <Logo />
        <p className="mono text-xs">Built for RoboFiesta · Problem Statement 3</p>
      </div>
    </footer>
  );
}
