import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import useAuth from "@/context/useAuth";
import { authHeaders, backendUrl } from "@/lib/apiClient";
type Policy = { activities: number; notifications: number; monitoring: number; logs: number; news: number };
const fields: [keyof Policy, string][] = [["activities", "Completed activities"], ["notifications", "Notifications"], ["monitoring", "Raw monitoring history"], ["logs", "Integration and job logs"], ["news", "Unsaved news articles"]];
export default function DataRetentionSection() {
 const { token, withAuth } = useAuth();
 const [policy, setPolicy] = useState<Policy | null>(null);
 const [caps, setCaps] = useState<Policy | null>(null);
 const [message, setMessage] = useState("");
 const [saving, setSaving] = useState(false);
 useEffect(() => { if (!token) return; let cancelled = false;
  void withAuth(async (auth) => { const res = await fetch(backendUrl("/api/v1/system/retention"), { headers: authHeaders(auth) }); if (!res.ok) throw new Error("Could not load retention settings"); return await res.json() as { policy: Policy; caps: Policy }; }).then((data) => { if (!cancelled) { setPolicy(data.policy); setCaps(data.caps); } }).catch((err: unknown) => { if (!cancelled) setMessage(err instanceof Error ? err.message : "Could not load retention settings"); });
  return () => { cancelled = true; };
 }, [token, withAuth]);
 async function save(event: FormEvent) { event.preventDefault(); if (!policy) return; setSaving(true); setMessage("");
  try { await withAuth(async (auth) => { const res = await fetch(backendUrl("/api/v1/system/retention"), { method: "PUT", headers: { ...authHeaders(auth), "Content-Type": "application/json" }, body: JSON.stringify(policy) }); const data = await res.json() as { error?: string; policy?: Policy; caps?: Policy }; if (!res.ok) throw new Error(data.error || "Could not save retention settings"); if (data.policy) setPolicy(data.policy); if (data.caps) setCaps(data.caps); }); setMessage("Retention settings saved."); } catch (err) { setMessage(err instanceof Error ? err.message : "Could not save retention settings"); } finally { setSaving(false); }
 }
 return <section className="space-y-4"><div><h3 className="text-lg font-medium">Data retention</h3><p className="text-sm text-muted-foreground">Choose how long to keep data. Active activities and saved articles are kept. Log retention applies when persistent logs are available.</p></div>{policy && <form className="space-y-4" onSubmit={save}>{fields.map(([key, label]) => <div className="space-y-2" key={key}><Label htmlFor={`retention-${key}`}>{label} (days)</Label><Input id={`retention-${key}`} type="number" required min={1} max={caps?.[key] || 3650} value={policy[key]} onChange={(event) => setPolicy({ ...policy, [key]: Number(event.target.value) })} />{Boolean(caps?.[key]) && <p className="text-sm text-muted-foreground">Maximum: {caps?.[key]} days</p>}</div>)}<Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save"}</Button></form>}{message && <p role="status" className="text-sm">{message}</p>}</section>;
}
