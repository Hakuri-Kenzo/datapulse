export function Logo() {
  return (
    <span className="flex items-center gap-2.5 text-xl font-semibold tracking-tight">
      <svg viewBox="0 0 24 24" className="size-6" aria-hidden>
        <path fill="var(--color-accent)" d="M2 2h9v9H2zM13 13h9v9h-9z" />
        <path fill="var(--color-accent)" opacity=".4" d="M13 2h9v9h-9zM2 13h9v9H2z" />
      </svg>
      DataPulse
    </span>
  );
}
