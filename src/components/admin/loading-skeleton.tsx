/** Placeholder shown while an admin page loads (each admin route has a loading.tsx using it). */
export function AdminSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading">
      <div className="h-8 w-48 rounded-md bg-neutral-100 animate-pulse" />
      <div className="h-4 w-72 rounded-md bg-neutral-100 animate-pulse" />
      <div className="mt-8 h-64 rounded-lg bg-neutral-100 animate-pulse" />
    </div>
  );
}
