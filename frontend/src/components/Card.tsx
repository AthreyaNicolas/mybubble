import { ReactNode } from "react";

export function Card({
  children,
  className = "",
  title,
  subtitle,
  right,
}: {
  children: ReactNode;
  className?: string;
  title?: ReactNode;
  subtitle?: ReactNode;
  right?: ReactNode;
}) {
  return (
    <section className={`glass rounded-2xl p-5 ${className}`}>
      {(title || right) && (
        <header className="flex items-start justify-between mb-4">
          <div>
            {title && (
              <h3 className="font-semibold tracking-tight text-base">{title}</h3>
            )}
            {subtitle && (
              <p className="text-xs text-ink-400 mt-0.5">{subtitle}</p>
            )}
          </div>
          {right}
        </header>
      )}
      {children}
    </section>
  );
}
