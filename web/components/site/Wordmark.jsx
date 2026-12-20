import Flame from './Flame';

// "KOTLIMENU" with two mustard flames above balanced letters (indices 1 = O, 6 = E).
const LETTERS = 'KOTLIMENU'.split('');
const FLAMES = new Set([1, 6]);

export default function Wordmark({ className = '', style }) {
  return (
    <span className={`site-logo ${className}`} style={style} aria-label="KotliMenu">
      {LETTERS.map((ch, i) => (
        <span key={i} style={{ position: 'relative' }} aria-hidden="true">
          {FLAMES.has(i) && <Flame className="flame" style={{ left: '0.08em' }} />}
          {ch}
        </span>
      ))}
    </span>
  );
}
