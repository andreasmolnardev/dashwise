import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export type IntegrationUpdateModalProps = { open: boolean; onOpenChange: (open: boolean) => void; name: string; currentVersion: string; targetVersion: string; addedPermissions: string[]; removedPermissions: string[]; onConfirm: () => void | Promise<void> };

export function IntegrationUpdateModal({ open, onOpenChange, name, currentVersion, targetVersion, addedPermissions, removedPermissions, onConfirm }: IntegrationUpdateModalProps) {
  const [step, setStep] = useState(0);
  const [approved, setApproved] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { if (open) { setStep(0); setApproved(false); setError(""); } }, [open, targetVersion]);
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent><DialogHeader><DialogTitle>Update {name}</DialogTitle><DialogDescription>{step === 0 ? "Review the version change." : "Review permission changes before updating."}</DialogDescription></DialogHeader>
    {step === 0 ? <p>{currentVersion} → {targetVersion}</p> : <div className="space-y-3"><div><p className="font-medium">Added permissions</p>{addedPermissions.length ? <ul className="list-disc pl-5">{addedPermissions.map((permission) => <li key={permission}>{permission}</li>)}</ul> : <p>None</p>}</div><div><p className="font-medium">Removed permissions</p>{removedPermissions.length ? <ul className="list-disc pl-5">{removedPermissions.map((permission) => <li key={permission}>{permission}</li>)}</ul> : <p>None</p>}</div>{addedPermissions.length > 0 && <label className="flex gap-2"><input type="checkbox" checked={approved} onChange={(event) => setApproved(event.target.checked)} />I approve the new permissions</label>}</div>}
    {error && <p role="alert">{error}</p>}<DialogFooter>{step === 0 ? <button className="rounded-md border px-3 py-2" type="button" onClick={() => setStep(1)}>Next</button> : <><button type="button" onClick={() => setStep(0)}>Back</button><button className="rounded-md border px-3 py-2" type="button" disabled={pending || (addedPermissions.length > 0 && !approved)} onClick={() => { setPending(true); setError(""); void Promise.resolve().then(onConfirm).then(() => onOpenChange(false)).catch(() => setError("The update failed. Please try again.")).finally(() => setPending(false)); }}>Confirm update</button></>}</DialogFooter></DialogContent></Dialog>;
}
