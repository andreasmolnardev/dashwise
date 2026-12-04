import { useState } from "react";

export type IntegrationRegistry = { id: string; url: string; official: boolean };
export type IntegrationRegistriesSectionProps = { registries: IntegrationRegistry[]; updatesAvailable: number; onAdd: (registry: { id: string; url: string }) => void | Promise<void>; onRemove: (id: string) => void | Promise<void>; onReviewUpdates: () => void };

export function IntegrationRegistriesSection({ registries, updatesAvailable, onAdd, onRemove, onReviewUpdates }: IntegrationRegistriesSectionProps) {
  const [id, setId] = useState("");
  const [url, setUrl] = useState("");
  return <section className="space-y-4" aria-labelledby="integration-registries-heading">
    <h2 id="integration-registries-heading" className="text-lg font-semibold">Integration registries</h2>
    {updatesAvailable > 0 && <div className="rounded-md border border-border bg-background/50 p-3"><button type="button" className="underline" onClick={onReviewUpdates}>{updatesAvailable} Integration updates available</button></div>}
    <p className="rounded-md border border-border bg-background/50 p-3 text-sm">Third-party registries can distribute code that runs on your Dashwise server. Only add registries you trust, and review requested permissions before installing or updating.</p>
    <ul className="space-y-2">{registries.map((registry) => <li key={registry.id} className="flex items-center justify-between gap-3 rounded-md border border-border p-3"><div><div>{registry.id}{registry.official ? " (official)" : ""}</div><div className="break-all text-sm text-muted-foreground">{registry.url}</div></div>{!registry.official && <button type="button" className="underline" onClick={() => void onRemove(registry.id)}>Remove</button>}</li>)}</ul>
    <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => { event.preventDefault(); void onAdd({ id, url }); }}>
      <label className="grid gap-1 text-sm">Registry ID<input className="rounded-md border bg-background px-3 py-2" required value={id} onChange={(event) => setId(event.target.value)} /></label>
      <label className="grid gap-1 text-sm">Catalog URL<input className="rounded-md border bg-background px-3 py-2" required type="url" value={url} onChange={(event) => setUrl(event.target.value)} /></label>
      <button className="rounded-md border px-3 py-2" type="submit">Add registry</button>
    </form>
  </section>;
}
