import { Band } from "@/components/page-header";

export default function Loading() {
  return (
    <div role="status" aria-label="Carregando">
      <Band>
        <div className="h-9 w-44 animate-pulse rounded-md bg-band-shelf" />
        <div className="h-11 animate-pulse rounded-md bg-band-shelf" />
      </Band>
      <ul className="mt-4">
        {[40, 28, 52, 36, 44].map((width) => (
          <li key={width} className="flex items-end gap-3.5 border-b-2 border-shelf pt-4">
            <div className="h-14 w-11 animate-pulse rounded-t-lg rounded-b-sm bg-muted" />
            <div className="mb-5 h-4 animate-pulse rounded bg-muted" style={{ width: `${width}%` }} />
          </li>
        ))}
      </ul>
    </div>
  );
}
