"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import useAuth from "@/context/useAuth";
import { authHeaders, backendUrl } from "@/lib/apiClient";

type Credential = { id: string; name: string; prefix: string; scopes: string[]; expiresAt: string };
const scopes = [
  ["resources:read", "Read resources"],
  ["resources:write", "Write resources"],
  ["activities:write", "Write activities"],
  ["mcp", "Access MCP"],
  ["rss:read", "Read RSS feeds"],
] as const;

export default function ApiTokensSection() {
  const { token, withAuth } = useAuth();
  const [credentials, setCredentials] = useState<Credential[]>([]);
  const [name, setName] = useState("");
  const [days, setDays] = useState(90);
  const [selected, setSelected] = useState<string[]>([]);
  const [secret, setSecret] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) { setCredentials([]); setSecret(null); setLoading(false); return; }
    let cancelled = false;
    setLoading(true);
    void withAuth(async (auth) => {
      const response = await fetch(backendUrl("/api/v1/auth/api-credentials"), { headers: authHeaders(auth) });
      if (!response.ok) throw new Error("Could not load API tokens.");
      return (await response.json() as { credentials: Credential[] }).credentials;
    }).then((items) => { if (!cancelled) setCredentials(items); })
      .catch((err) => { if (!cancelled) setError(err instanceof Error ? err.message : String(err)); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [token, withAuth]);

  async function request(path: string, method: string, body?: unknown) {
    return withAuth(async (auth) => {
      const response = await fetch(backendUrl(`/api/v1/auth/api-credentials${path}`), {
        method, headers: { ...authHeaders(auth), ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(typeof result.error === "string" ? result.error : "API token request failed.");
      }
      return response;
    });
  }

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(null); setNotice(null);
    try {
      const response = await request("", "POST", { name, expiresInDays: days, scopes: selected });
      const result = await response.json() as { credential: Credential; token: string };
      setCredentials((current) => [result.credential, ...current]); setSecret(result.token); setName(""); setSelected([]);
    } catch (err) { setError(err instanceof Error ? err.message : String(err)); }
    finally { setBusy(false); }
  }

  async function revoke(id: string) {
    setBusy(true); setError(null); setNotice(null);
    try { await request(`/${encodeURIComponent(id)}`, "DELETE"); setCredentials((current) => current.filter((item) => item.id !== id)); }
    catch (err) { setError(err instanceof Error ? err.message : String(err)); }
    finally { setBusy(false); }
  }

  return <section className="space-y-4">
    <div><h2 className="text-xl font-semibold">API tokens</h2><p className="text-sm text-muted-foreground">Create tokens with only the access each client needs.</p></div>
    {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
    {notice && <p role="status" className="text-sm text-muted-foreground">{notice}</p>}
    {secret && <div className="space-y-2 rounded-md border border-white/20 bg-black/20 p-3">
      <p className="text-sm">Copy this token now. It will not be shown again.</p>
      <code className="block break-all text-sm">{secret}</code>
      <div className="flex gap-2"><Button type="button" variant="secondary" onClick={() => void navigator.clipboard.writeText(secret).then(() => setNotice("Token copied.")).catch(() => setError("Could not copy token. Select and copy it manually."))}>Copy token</Button><Button type="button" variant="ghost" onClick={() => setSecret(null)}>Dismiss</Button></div>
    </div>}
    <form onSubmit={(event) => void create(event)} className="space-y-3 rounded-md border border-white/10 p-3">
      <div className="grid gap-3 sm:grid-cols-2"><div className="space-y-1"><Label htmlFor="api-token-name">Name</Label><Input id="api-token-name" required maxLength={80} value={name} onChange={(event) => setName(event.target.value)} /></div><div className="space-y-1"><Label htmlFor="api-token-expiry">Expires in days</Label><Input id="api-token-expiry" type="number" required min={1} max={365} value={days} onChange={(event) => setDays(Number(event.target.value))} /></div></div>
      <fieldset className="space-y-2"><legend className="text-sm font-medium">Allowed scopes</legend>{scopes.map(([scope, label]) => <label key={scope} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={selected.includes(scope)} onChange={(event) => setSelected((current) => event.target.checked ? [...current, scope] : current.filter((item) => item !== scope))} />{label} <span className="text-muted-foreground">({scope})</span></label>)}</fieldset>
      <Button type="submit" disabled={busy || selected.length === 0 || Boolean(secret)}>Create token</Button>
    </form>
    {loading ? <p className="text-sm text-muted-foreground">Loading tokens…</p> : credentials.length === 0 ? <p className="text-sm text-muted-foreground">No API tokens created.</p> : <div className="space-y-2">{credentials.map((credential) => <div key={credential.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-white/10 p-3"><div><p className="font-medium">{credential.name} <span className="font-mono text-xs text-muted-foreground">{credential.prefix}…</span></p><p className="text-sm text-muted-foreground">{credential.scopes.join(", ")} · Expires {new Date(credential.expiresAt).toLocaleDateString()}</p></div><Button type="button" variant="secondary" disabled={busy} onClick={() => void revoke(credential.id)}>Revoke</Button></div>)}</div>}
  </section>;
}
