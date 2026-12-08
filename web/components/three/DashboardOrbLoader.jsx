'use client';

import dynamic from 'next/dynamic';

const DashboardOrb = dynamic(() => import('@/components/three/DashboardOrb'), {
  ssr: false,
  loading: () => <div className="h-10 w-10 rounded-full bg-gradient-to-br from-ember-300 via-ember-500 to-ember-700 shadow-[0_0_28px_rgba(249,115,22,0.35)]" />,
});

export default function DashboardOrbLoader() {
  return <div className="pointer-events-none absolute right-0 top-0 hidden md:block"><DashboardOrb /></div>;
}
