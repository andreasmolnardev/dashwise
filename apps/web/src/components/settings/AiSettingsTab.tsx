"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import useAuth from "@/context/useAuth";
import { authHeaders, backendUrl } from "@/lib/apiClient";

type Provider = { id: string; name: string; baseUrl: string; defaultModel: string; hasApiKey: boolean };
type UseCase = { id: string; label: string; enabled: boolean; providerId: string; model: string; triggerMode: "manual" | "auto" };
type Settings = { defaultProviderId: string; useCases: UseCase[] };
type Draft = { name: string; baseUrl: string; apiKey: string; defaultModel: string };
const emptyDraft: Draft = { name: "", baseUrl: "", apiKey: "", defaultModel: "" };

export function AiSettingsTab() {
  const { token, withAuth } = useAuth();
  const [providers, setProviders] = useState<Provider[]>([]);
  const [settings, setSettings] = useState<Settings>({ defaultProviderId: "", useCases: [] });
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const request = useCallback(async (path: string, method = "GET", body?: unknown) => withAuth(async (auth) => {
    const response = await fetch(backendUrl(`/api/v1/ai${path}`), { method, headers: { ...authHeaders(auth), ...(body === undefined ? {} : { "Content-Type": "application/json" }) }, body: body === undefined ? undefined : JSON.stringify(body) });
    if (!response.ok) { const data = await response.json().catch(() => ({})) as { error?: string }; throw new Error(data.error || `Request failed (${response.status})`); }
    return response.status === 204 ? null : response.json();
  }), [withAuth]);
  const reload = useCallback(async () => { const [p, s] = await Promise.all([request("/providers"), request("/settings")]); setProviders(p as Provider[]); setSettings(s as Settings); }, [request]);
  useEffect(() => { if (token) void reload().catch((e: unknown) => setError(e instanceof Error ? e.message : String(e))); }, [token, reload]);
  async function run(action: () => Promise<void>) { setBusy(true); setError(""); setNotice(""); try { await action(); } catch (e) { setError(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); } }
  function saveProvider(event: FormEvent) { event.preventDefault(); void run(async () => { await request(editing ? `/providers/${encodeURIComponent(editing)}` : "/providers", editing ? "PUT" : "POST", draft); setDraft(emptyDraft); setEditing(null); await reload(); setNotice("Provider saved."); }); }
  function updateUseCase(item: UseCase) { void run(async () => { const result = await request(`/use-cases/${encodeURIComponent(item.id)}`, "PUT", item); setSettings(result as Settings); }); }
  const selectClass = "border-input bg-background w-full rounded-md border px-3 py-2 text-sm";
  return <div className="space-y-6">
    <div><h2 className="text-lg font-medium">AI providers</h2><p className="text-muted-foreground text-sm">Connect an OpenAI-compatible endpoint to use AI features.</p></div>
    {error && <p role="alert" className="text-destructive text-sm">{error}</p>}{notice && <p role="status" className="text-sm">{notice}</p>}
    <div className="space-y-3">{providers.map((p) => <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/20 bg-white/5 p-4"><div><div className="font-medium">{p.name}</div><div className="text-muted-foreground text-sm">{p.baseUrl} · {p.defaultModel}</div></div><div className="flex gap-2"><Button type="button" variant="outline" disabled={busy} onClick={() => { setEditing(p.id); setDraft({ name: p.name, baseUrl: p.baseUrl, defaultModel: p.defaultModel, apiKey: "" }); }}>Edit</Button><Button type="button" variant="outline" disabled={busy} onClick={() => void run(async () => { await request(`/providers/${encodeURIComponent(p.id)}/test`, "POST"); setNotice("Connection successful."); })}>Test</Button><Button type="button" variant="outline" disabled={busy} onClick={() => { if (window.confirm(`Delete ${p.name}?`)) void run(async () => { await request(`/providers/${encodeURIComponent(p.id)}`, "DELETE"); await reload(); }); }}>Delete</Button></div></div>)}</div>
    <form onSubmit={saveProvider} className="space-y-3 rounded-lg border border-white/20 bg-white/5 p-4"><h3 className="font-medium">{editing ? "Edit provider" : "Add provider"}</h3><div className="grid gap-3 sm:grid-cols-2">{([['name', 'Name'], ['baseUrl', 'Base URL'], ['defaultModel', 'Default model'], ['apiKey', 'API key']] as const).map(([key, label]) => <div key={key} className="space-y-1"><Label htmlFor={`ai-${key}`}>{label}</Label><Input id={`ai-${key}`} type={key === "apiKey" ? "password" : "text"} required={key !== "apiKey"} value={draft[key]} placeholder={key === "apiKey" && editing ? "Leave blank to keep existing key" : undefined} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} /></div>)}</div><div className="flex gap-2"><Button disabled={busy} type="submit">Save provider</Button>{editing && <Button type="button" variant="outline" onClick={() => { setEditing(null); setDraft(emptyDraft); }}>Cancel</Button>}</div></form>
    <div className="space-y-2"><Label htmlFor="ai-default">Default AI provider</Label><select id="ai-default" className={selectClass} value={settings.defaultProviderId} disabled={busy || !providers.length} onChange={(e) => void run(async () => { const result = await request("/settings", "PUT", { defaultProviderId: e.target.value }); setSettings(result as Settings); })}><option value="">Select a provider</option>{providers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
    {providers.length > 0 && <div className="space-y-4"><h3 className="font-medium">AI features</h3>{settings.useCases.map((item) => <div key={item.id} className="space-y-3 rounded-lg border border-white/20 bg-white/5 p-4"><div className="flex items-center justify-between"><Label htmlFor={`ai-enabled-${item.id}`}>{item.label}</Label><Switch id={`ai-enabled-${item.id}`} checked={item.enabled} disabled={busy} onCheckedChange={(enabled) => updateUseCase({ ...item, enabled })} /></div><div className="grid gap-3 sm:grid-cols-3"><div className="space-y-1"><Label htmlFor={`ai-provider-${item.id}`}>Provider</Label><select id={`ai-provider-${item.id}`} className={selectClass} value={item.providerId} disabled={busy} onChange={(e) => updateUseCase({ ...item, providerId: e.target.value })}><option value="">Use default</option>{providers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div><div className="space-y-1"><Label htmlFor={`ai-model-${item.id}`}>Model override</Label><Input id={`ai-model-${item.id}`} key={`${item.id}-${item.model}`} defaultValue={item.model} placeholder="Use provider default" disabled={busy} onBlur={(e) => { if (e.target.value !== item.model) updateUseCase({ ...item, model: e.target.value }); }} /></div><div className="space-y-1"><Label htmlFor={`ai-trigger-${item.id}`}>Trigger</Label><select id={`ai-trigger-${item.id}`} className={selectClass} value={item.triggerMode} disabled={busy} onChange={(e) => updateUseCase({ ...item, triggerMode: e.target.value as UseCase["triggerMode"] })}><option value="manual">Manual</option><option value="auto">Auto</option></select></div></div></div>)}</div>}
  </div>;
}
export default AiSettingsTab;
