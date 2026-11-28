/** Tellbook logo: a tell in three layers on its base line, redrawn as a vector from the supplied artwork. */
export function TellbookMark({ className }: { className?: string }) {
  return (
    <svg viewBox="56 96 568 196" className={className} role="img" aria-label="Tellbook">
      <path d="M100 266 C190 130 260 103 340 103 C420 103 490 130 580 266 Z" fill="#EBC4A3" />
      <path d="M148 266 C220 176 280 153 340 153 C400 153 460 176 532 266 Z" fill="#D98A5F" />
      <path d="M205 266 C255 216 295 200 340 200 C385 200 425 216 477 266 Z" fill="#B5532E" />
      <rect x="60" y="263" width="560" height="25" rx="10" fill="#B5532E" />
    </svg>
  );
}
