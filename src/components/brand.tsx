/**
 * DANG IT. brand marks. The symbol is a bold "D" with the signature lime
 * full stop — the full stop is the brand: a decision made, a day conquered.
 */
export function Symbol({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden>
      <rect width="64" height="64" rx="16" fill="#141615" />
      <path fillRule="evenodd" d="M13 13h14.5C38.3 13 46 21.2 46 32s-7.7 19-18.5 19H13zM22.5 21.5v21h4.5c6 0 9.5-4.3 9.5-10.5S33 21.5 27 21.5z" fill="#F3F3ED" />
      <circle cx="53" cy="46" r="5.5" fill="#C6F36B" />
    </svg>
  );
}

export function Wordmark({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <span className={`inline-flex items-baseline font-black tracking-[-0.04em] ${className ?? ""}`} aria-label="DANG IT.">
      <span aria-hidden>{compact ? "DANG" : "DANG IT"}</span>
      <span aria-hidden className="text-brand">.</span>
    </span>
  );
}
