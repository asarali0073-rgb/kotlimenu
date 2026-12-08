import { notFound } from 'next/navigation';
import { getDisplayData } from '@/lib/display';
import DisplayClient from '@/components/DisplayClient';
export const dynamic = 'force-dynamic';

export function generateMetadata({ params }) { return { title: `KotliMenu Display ${params.id}` }; }

export default async function DisplayPage({ params }) {
  const initial = await getDisplayData(params.id);
  if (!initial) notFound();
  return <DisplayClient id={params.id} initial={initial} />;
}
