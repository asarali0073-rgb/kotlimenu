import './globals.css';

export const metadata = {
  title: 'KotliMenu',
  description: 'Cloud-based digital menu management for restaurants',
  icons: { icon: '/favicon.png' },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
