import './site.css';
import { Castoro, Jost } from 'next/font/google';

// Public-site fonts (self-hosted at build time by next/font). display:'block' per the spec.
const castoro = Castoro({ subsets: ['latin'], weight: '400', style: ['normal', 'italic'], display: 'block', variable: '--font-castoro' });
const jost = Jost({ subsets: ['latin'], weight: ['400', '500', '600', '700'], display: 'block', variable: '--font-jost' });

export default function SiteLayout({ children }) {
  return <div className={`site ${castoro.variable} ${jost.variable}`}>{children}</div>;
}
