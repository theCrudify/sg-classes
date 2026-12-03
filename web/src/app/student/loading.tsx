import { Skeleton } from '@/components/ui/States';

export default function Loading() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true">
      <Skeleton className="h-8 w-48" />
      <Skeleton />
      <Skeleton />
    </div>
  );
}
