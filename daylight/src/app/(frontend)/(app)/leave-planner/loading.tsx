export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading leave planner" className="animate-pulse">
      <div className="h-4 w-48 rounded bg-line" />
      <div className="mt-4 h-9 w-72 rounded bg-line" />
      <div className="mt-3 h-4 w-96 rounded bg-line" />
      <div className="mt-8 grid gap-5 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="card h-[126px]" />
        ))}
      </div>
      <div className="card mt-5 h-[520px]" />
    </div>
  )
}
