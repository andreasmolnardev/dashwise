import { useEffect, useState } from "react";
import useAuth from "@/context/useAuth";
import { authHeaders, backendUrl } from "@/lib/apiClient";
type Info = { version: string; branch: string; commitSha: string; buildDate: string; channel: string };
export default function AppInfoBuildMetadata() {
 const { token, withAuth } = useAuth();
 const [info, setInfo] = useState<Info | null>(null);
 const [error, setError] = useState(false);
 useEffect(() => { if (!token) return; let cancelled = false;
  void withAuth(async (auth) => { const res = await fetch(backendUrl("/api/v1/system/build-info"), { headers: authHeaders(auth) }); if (!res.ok) throw new Error(); return await res.json() as Info; }).then((data) => { if (!cancelled) setInfo(data); }).catch(() => { if (!cancelled) setError(true); });
  return () => { cancelled = true; };
 }, [token, withAuth]);
 if (error) return <p>Could not load build information.</p>;
 if (!info) return <p>Loading build information…</p>;
 return <dl className="grid grid-cols-2 gap-2 text-sm">{Object.entries({ Version: info.version, Branch: info.branch, Commit: info.commitSha, "Build date": info.buildDate, Channel: info.channel }).map(([label, value]) => <div key={label}><dt className="text-muted-foreground">{label}</dt><dd className="break-all">{value}</dd></div>)}</dl>;
}
