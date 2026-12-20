// Mustard flame accent used above letters of the KOTLIMENU wordmark (from the spec).
export default function Flame({ className, style }) {
  return (
    <svg className={className} style={style} viewBox="0 0 12 16" aria-hidden="true" focusable="false">
      <path d="M6 0c1 3 5 5 5 9.5A5 5 0 0 1 1 9.5C1 7 3 6 3 3.5 4.5 5 4.8 6 5 7 6 5 6.5 3 6 0z" fill="var(--mus)" />
    </svg>
  );
}
