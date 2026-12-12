export default function DocumentLoading() {
  return (
    <div className="min-h-screen bg-[#e9ede8]">
      <div className="flex h-16 items-center gap-4 border-b border-[#dfe4dc] bg-white px-5">
        <div className="h-9 w-9 animate-pulse rounded-lg bg-[#edf0eb]" />
        <div className="space-y-2"><div className="h-4 w-64 max-w-[50vw] animate-pulse rounded bg-[#edf0eb]" /><div className="h-2 w-28 animate-pulse rounded bg-[#f0f2ee]" /></div>
        <div className="ml-auto h-9 w-24 animate-pulse rounded-lg bg-[#edf0eb]" />
      </div>
      <div className="h-[98px] animate-pulse border-b border-[#dfe4dc] bg-[#fafbf9]" />
      <div className="mx-auto mt-9 min-h-[900px] w-[794px] max-w-[90vw] animate-pulse bg-white p-24 shadow-xl">
        <div className="h-3 w-24 rounded bg-[#f0f2ee]" /><div className="mt-16 h-9 w-3/4 rounded bg-[#edf0eb]" /><div className="mt-8 space-y-3">{[100, 96, 98, 82].map((width) => <div key={width} className="h-3 rounded bg-[#f0f2ee]" style={{ width: `${width}%` }} />)}</div><div className="mt-12 h-6 w-1/3 rounded bg-[#edf0eb]" /><div className="mt-6 h-56 rounded border border-[#edf0eb] bg-[#fafbf9]" />
      </div>
    </div>
  );
}
