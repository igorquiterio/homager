/** Uma casa com o nível do estoque dentro. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <path d="M16 3 4 12.6V26a3 3 0 0 0 3 3h18a3 3 0 0 0 3-3V12.6Z" className="fill-primary" />
      <path d="M8.5 19h15v4.5a1.5 1.5 0 0 1-1.5 1.5H10a1.5 1.5 0 0 1-1.5-1.5Z" className="fill-low" />
      <path d="M8.5 15h15" className="stroke-primary-foreground" strokeWidth="1.6" strokeLinecap="round" strokeDasharray="2 2.6" />
    </svg>
  );
}
