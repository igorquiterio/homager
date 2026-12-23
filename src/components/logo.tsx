/** Um pote de despensa vazio, o mesmo desenho do ícone do app. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect x="7.5" y="2.5" width="17" height="4.4" rx="1.6" fill="currentColor" />
      <path d="M10.5 9h11a4 4 0 0 1 4 4v12.5a3 3 0 0 1-3 3h-13a3 3 0 0 1-3-3V13a4 4 0 0 1 4-4Z" fill="none" stroke="currentColor" strokeWidth="2.4" />
    </svg>
  );
}
