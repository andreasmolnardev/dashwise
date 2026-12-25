import { lazy, Suspense, useState } from "react";
import { Button } from "@/components/ui/button";
import { ShowcaseFrame, ShowcaseSegmentedControl } from "../../components/ShowcaseFrame";
import { EDIT_LINK_FIXTURE } from "./fixtures";
import {
  EditLinkModalOptionA,
  EditLinkModalOptionB,
  EditLinkModalOptionC,
  EditLinkModalOptionD,
  type EditLinkDraft,
} from "./variants";

const LinkDetailsForm = lazy(() => import("@/components/settings/LinkDetailsForm"));
const CreateLinksItemDialog = lazy(() => import("@/components/links/CreateLinksItemDialog"));

type ModalVariant = "before" | "before-add" | "option-a" | "option-b" | "option-c" | "option-d";

const VARIANT_OPTIONS: { value: ModalVariant; label: string }[] = [
  { value: "before", label: "before: edit" },
  { value: "before-add", label: "ref: links app" },
  { value: "option-a", label: "option a" },
  { value: "option-b", label: "option b" },
  { value: "option-c", label: "option c" },
  { value: "option-d", label: "option d: url-first" },
];

const VARIANT_NOTES: Record<ModalVariant, string> = {
  before:
    "Current production LinkDetailsForm (Edit Link mode) rendered inline with prepopulated data.",
  "before-add":
    "Real CreateLinksItemDialog from the Dashwise Links app (apps/web/src/components/links/CreateLinksItemDialog.tsx) as a reference.",
  "option-a":
    "Compact header preview strip surfaces identity, group badge, and status dot immediately; body stays a clean 2-column grid with zero redundant copy.",
  "option-b":
    "Single-column progressive disclosure with tabs (General / Appearance / URLs & Checks) — keeps the initial view calm and gives the interactive preview room in Appearance.",
  "option-c":
    "Split inspector pairs a dedicated left live tile canvas (with always-visible corner drag handle and label hide toggle) with a crisp right-side form.",
  "option-d":
    "URL-first 2-column layout with minimal nested cards: borderless live preview on the left, URL with inline group picker on top right, icon + title beneath, and hairline-separated Enable monitoring toggle.",
};

export default function EditLinkModalProposalPage() {
  const [variant, setVariant] = useState<ModalVariant>("option-d");
  const [linksAppDialogOpen, setLinksAppDialogOpen] = useState(false);
  const [draft, setDraft] = useState<EditLinkDraft>({
    name: EDIT_LINK_FIXTURE.title || "Proxmox VE",
    url: EDIT_LINK_FIXTURE.url || "https://pve.local:8006",
    iconUrl: EDIT_LINK_FIXTURE.iconUrl || "",
    group: EDIT_LINK_FIXTURE.collection || "Infrastructure",
    folder: EDIT_LINK_FIXTURE.folder || "",
    statusCheck: Boolean(EDIT_LINK_FIXTURE.statusCheck),
    showStatusDot: true,
    hideLabel: false,
    tileStyle: "compact",
  });

  const patchDraft = (patch: Partial<EditLinkDraft>) =>
    setDraft((prev) => ({ ...prev, ...patch }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ShowcaseSegmentedControl
          label="Edit link modal variant"
          value={variant}
          onValueChange={setVariant}
          options={VARIANT_OPTIONS}
        />
      </div>

      <ShowcaseFrame
        title={VARIANT_OPTIONS.find((opt) => opt.value === variant)?.label ?? variant}
        description={VARIANT_NOTES[variant]}
        defaultSurface="frosted-dark"
      >
        {variant === "before" && (
          <div className="mx-auto w-full max-w-2xl rounded-2xl frosted p-6 text-foreground shadow-2xl">
            <h3 className="mb-4 text-lg font-semibold">Edit Link</h3>
            <Suspense fallback={<p className="text-sm text-muted-foreground">Loading…</p>}>
              <LinkDetailsForm
                link={{
                  id: EDIT_LINK_FIXTURE.id,
                  name: draft.name,
                  url: draft.url,
                  icon: draft.iconUrl,
                  linkGroup: draft.group,
                  folder: draft.folder,
                  statusCheck: draft.statusCheck,
                }}
                onClose={() => {}}
                onOptimisticSave={() => {}}
              />
            </Suspense>
          </div>
        )}

        {variant === "before-add" && (
          <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
            <p className="max-w-md text-xs text-white/65">
              Opens the real production <code>CreateLinksItemDialog</code> from the Dashwise Links
              app (it portals as a modal dialog).
            </p>
            <Button size="sm" onClick={() => setLinksAppDialogOpen(true)}>
              Open Links App Add Link Modal
            </Button>
            <Suspense fallback={null}>
              <CreateLinksItemDialog
                open={linksAppDialogOpen}
                onOpenChange={setLinksAppDialogOpen}
              />
            </Suspense>
          </div>
        )}

        {variant === "option-a" && (
          <EditLinkModalOptionA draft={draft} onChange={patchDraft} />
        )}

        {variant === "option-b" && (
          <EditLinkModalOptionB draft={draft} onChange={patchDraft} />
        )}

        {variant === "option-c" && (
          <EditLinkModalOptionC draft={draft} onChange={patchDraft} />
        )}

        {variant === "option-d" && (
          <EditLinkModalOptionD draft={draft} onChange={patchDraft} />
        )}
      </ShowcaseFrame>

      <section className="space-y-2 px-1">
        <h2 className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
          layout hypotheses
        </h2>
        <ul className="space-y-1 text-xs text-neutral-500 dark:text-neutral-400">
          <li>
            <strong>option a (compact header):</strong> fastest to scan and edit when you only
            change name, URL, or group.
          </li>
          <li>
            <strong>option b (tabbed):</strong> lowest visual clutter; separates secondary URLs and
            monitoring cleanly from daily edits.
          </li>
          <li>
            <strong>option c (split inspector):</strong> best when tuning how the tile actually
            looks (corner drag handle, label visibility, icon swap) alongside its metadata.
          </li>
        </ul>
      </section>
    </div>
  );
}
