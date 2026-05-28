import { Moon, Sparkles } from "lucide-react";

/** Placeholder for module types we haven't implemented a renderer for yet. */
export function GenericModule({
  title, isDormant, color, lockedUntil,
}: {
  title: string;
  isDormant?: boolean;
  color: string;
  lockedUntil?: string | null;
}) {
  if (isDormant) {
    return (
      <div className="space-y-4">
        <div className="hairline rounded-xl p-5 text-center">
          <Moon size={28} className="mx-auto text-ink-400 mb-2" />
          <h3 className="font-bold text-lg" style={{ color }}>{title}</h3>
          <p className="mt-2 text-sm text-ink-300">
            This planet is dormant. It holds a place in your system but isn't
            in your current focus rotation.
          </p>
          {lockedUntil && (
            <div className="mt-3 text-xs text-amber-300">
              Cooldown — activatable on {lockedUntil}
            </div>
          )}
        </div>
        <div className="hairline rounded-xl p-4 space-y-2 text-sm">
          <div className="font-semibold flex items-center gap-1.5">
            <Sparkles size={14} style={{ color }} />
            Suggested uses
          </div>
          <ul className="text-ink-300 space-y-1 pl-5 list-disc">
            <li>Reserve it for a quarterly focus you want to honour later.</li>
            <li>Use it as a holding bay during transition periods.</li>
            <li>Configure a module type now, activate when ready.</li>
          </ul>
        </div>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <div className="hairline rounded-xl p-5">
        <h3 className="font-bold text-lg" style={{ color }}>{title}</h3>
        <p className="mt-2 text-sm text-ink-300">
          This module's renderer hasn't been built yet — the data layer is in
          place, you just need a UI specific to this planet type.
        </p>
      </div>
    </div>
  );
}
