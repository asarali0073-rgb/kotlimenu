export default function Brand({ size = 40, subtitle = true }) {
  return (
    <div className="flex items-center gap-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo-icon.png" alt="KotliMenu logo" width={size} height={size} style={{ width: size, height: size }} />
      <div className="leading-tight">
        <div className="text-xl font-bold tracking-tight text-white">Kotli<span className="text-ember-500">Menu</span></div>
        {subtitle && <div className="text-xs text-neutral-400">Digital Menu Management</div>}
      </div>
    </div>
  );
}
