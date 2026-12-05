import { SchoolGate } from '@/components/school-gate'

export default async function SkolaPage({ params }: { params: Promise<{ skola: string }> }) {
  const { skola } = await params
  return <SchoolGate slug={skola.toLowerCase()} />
}
