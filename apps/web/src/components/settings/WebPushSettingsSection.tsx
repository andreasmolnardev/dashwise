import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import useAuth from "@/context/useAuth";
import { authHeaders, backendUrl } from "@/lib/apiClient";

type Device = { id: string; endpoint: string; deviceName: string; enabled: boolean };

export default function WebPushSettingsSection() {
  const { token, withAuth } = useAuth();
  const [devices, setDevices] = useState<Device[]>([]);
  const [endpoint, setEndpoint] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const supported = typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  const request = useCallback(async <T,>(path: string, init?: RequestInit): Promise<T> => withAuth(async (auth) => {
    const response = await fetch(backendUrl(path), { ...init, headers: { ...authHeaders(auth), ...(init?.body ? { "Content-Type": "application/json" } : {}) } });
    if (!response.ok) throw new Error("Could not update browser notifications");
    return response.status === 204 ? undefined as T : await response.json() as T;
  }), [withAuth]);
  const refresh = useCallback(async () => {
    const list = await request<Device[]>("/api/v1/push/subscriptions");
    setDevices(list);
    const registration = await navigator.serviceWorker.getRegistration("/");
    setEndpoint((await registration?.pushManager.getSubscription())?.endpoint || null);
  }, [request]);
  useEffect(() => {
    if (!token || !supported) return;
    void refresh().catch((error: unknown) => setMessage(error instanceof Error ? error.message : "Could not load devices"));
  }, [token, supported, refresh]);
  async function enable() {
    setBusy(true); setMessage("");
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") throw new Error("Notification permission was not granted.");
      const { publicKey } = await request<{ publicKey: string }>("/api/v1/push/vapid-public-key");
      const raw = atob(publicKey.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - publicKey.length % 4) % 4));
      const key = Uint8Array.from(raw, (char) => char.charCodeAt(0));
      const registration = await navigator.serviceWorker.register("/sw.js");
      const subscription = await registration.pushManager.getSubscription() || await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
      const json = subscription.toJSON();
      await request("/api/v1/push/subscriptions", { method: "POST", body: JSON.stringify({ endpoint: subscription.endpoint, p256dh: json.keys?.p256dh, auth: json.keys?.auth, deviceName: navigator.userAgent, enabled: true }) });
      await refresh(); setMessage("Browser notifications enabled.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not enable browser notifications"); } finally { setBusy(false); }
  }
  async function remove(device: Device) {
    setBusy(true); setMessage("");
    try {
      await request(`/api/v1/push/subscriptions/${encodeURIComponent(device.id)}`, { method: "DELETE" });
      if (device.endpoint === endpoint) {
        const registration = await navigator.serviceWorker.getRegistration("/");
        await (await registration?.pushManager.getSubscription())?.unsubscribe();
      }
      await refresh(); setMessage("Device removed.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not remove device"); } finally { setBusy(false); }
  }
  const current = devices.find((device) => device.endpoint === endpoint && device.enabled);
  return <section className="space-y-4"><div><h3 className="text-lg font-medium">Browser notifications</h3><p className="text-sm text-muted-foreground">Receive notifications on registered devices when Dashwise is closed.</p></div>{!supported ? <p className="text-sm">Browser notifications are not available in this browser.</p> : <><Button disabled={busy} onClick={() => current ? void remove(current) : void enable()}>{current ? "Disable on this device" : "Enable on this device"}</Button>{devices.length > 0 && <ul className="space-y-2">{devices.map((device) => <li key={device.id} className="flex items-center justify-between gap-4"><span className="min-w-0 break-all text-sm">{device.deviceName || "Browser"}{device.endpoint === endpoint ? " (this device)" : ""}{!device.enabled ? " (disabled)" : ""}</span><Button variant="outline" disabled={busy} onClick={() => void remove(device)}>Remove</Button></li>)}</ul>}</>}{message && <p role="status" className="text-sm">{message}</p>}</section>;
}
