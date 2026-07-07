export default function PortalLoading() {
  return (
    <div className="min-h-screen bg-background p-4 md:p-8" role="status" aria-label="Loading page">
      <div className="mx-auto max-w-[1600px] space-y-6 animate-pulse">
        <div className="h-14 rounded-2xl bg-muted/70" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="h-28 rounded-2xl bg-muted/60" />
          ))}
        </div>
        <div className="h-[360px] rounded-3xl bg-muted/50" />
      </div>
      <span className="sr-only">Loading portal section</span>
    </div>
  )
}
