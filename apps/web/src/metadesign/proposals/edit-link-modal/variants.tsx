import { useState } from "react";
import { Icon } from "@iconify-icon/react";
import { Check, ChevronDown, ChevronsUpDown, ExternalLink, Pencil, Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import AppIcon from "@dashwise/app-icon";
import { SlidingPillTabs } from "@dashwise/ui";
import { cn } from "@/lib/utils";
import {
  DEFAULT_TILE_PROPOSAL_CONFIG,
  LinkTileVariantB,
} from "../better-link-tiles/variant-b";
import {
  EDIT_LINK_GROUPS,
  EDIT_LINK_ICON_CHOICES,
  EDIT_LINK_SECONDARY_URLS,
} from "./fixtures";

export interface EditLinkDraft {
  name: string;
  url: string;
  iconUrl: string;
  group: string;
  folder: string;
  statusCheck: boolean;
  showStatusDot: boolean;
  hideLabel: boolean;
  tileStyle: "compact" | "default";
}

type VariantProps = {
  draft: EditLinkDraft;
  onChange: (patch: Partial<EditLinkDraft>) => void;
};

const MONITORING_PREVIEW = { "link-edit-demo": { id: "mon-1", status: "healthy" } };

/**
 * Option A: Compact horizontal header preview strip + clean 2-column form body.
 */
export function EditLinkModalOptionA({ draft, onChange }: VariantProps) {
  return (
    <div className="mx-auto w-full max-w-2xl overflow-hidden rounded-2xl frosted text-foreground shadow-2xl">
      {/* Header with compact live preview */}
      <div className="flex items-center justify-between gap-4 border-b border-white/10 px-5 py-4">
        <div className="flex min-w-0 items-center gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl frosted p-2">
            <img
              src={draft.iconUrl.replace(/^url:/, "")}
              alt={draft.name}
              className="h-full w-full object-contain"
            />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="truncate text-base font-semibold">
                {draft.name || "Untitled link"}
              </h3>
              <span className="shrink-0 rounded-full bg-white/10 px-2 py-0.5 text-[11px] text-white/75">
                {draft.group}
              </span>
              {draft.statusCheck && (
                <span
                  className="h-2 w-2 shrink-0 rounded-full bg-primary"
                  title="Status check enabled"
                />
              )}
            </div>
            <p className="truncate font-mono text-xs text-white/50">{draft.url || "https://..."}</p>
          </div>
        </div>
        <button
          type="button"
          aria-label="Close"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-white/55 transition-colors hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Body */}
      <div className="grid gap-5 p-5 sm:grid-cols-2">
        <div className="space-y-3.5">
          <div className="space-y-1.5">
            <Label htmlFor="opt-a-name" className="text-xs text-white/70">
              name
            </Label>
            <Input
              id="opt-a-name"
              value={draft.name}
              onChange={(e) => onChange({ name: e.target.value })}
              className="frosted"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="opt-a-url" className="text-xs text-white/70">
              url
            </Label>
            <Input
              id="opt-a-url"
              value={draft.url}
              onChange={(e) => onChange({ url: e.target.value })}
              className="frosted font-mono text-xs"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-white/70">icon</Label>
            <div className="flex flex-wrap gap-1.5">
              {EDIT_LINK_ICON_CHOICES.map((choice) => {
                const active = draft.iconUrl === choice.url;
                return (
                  <button
                    key={choice.name}
                    type="button"
                    title={choice.name}
                    onClick={() => onChange({ iconUrl: choice.url })}
                    className={`flex h-9 w-9 items-center justify-center rounded-lg border p-1.5 transition-colors ${
                      active
                        ? "border-primary bg-primary/15"
                        : "border-white/10 bg-white/5 hover:bg-white/10"
                    }`}
                  >
                    <img
                      src={choice.url.replace(/^url:/, "")}
                      alt={choice.name}
                      className="h-full w-full object-contain"
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="space-y-3.5">
          <div className="space-y-1.5">
            <Label htmlFor="opt-a-group" className="text-xs text-white/70">
              group
            </Label>
            <select
              id="opt-a-group"
              value={draft.group}
              onChange={(e) => onChange({ group: e.target.value })}
              className="h-9 w-full rounded-md border border-white/15 bg-black/30 px-2.5 text-sm text-white outline-none focus:border-primary"
            >
              {EDIT_LINK_GROUPS.map((g) => (
                <option key={g} value={g} className="bg-neutral-900">
                  {g}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="opt-a-folder" className="text-xs text-white/70">
              folder
            </Label>
            <Input
              id="opt-a-folder"
              value={draft.folder}
              onChange={(e) => onChange({ folder: e.target.value })}
              placeholder="optional"
              className="frosted"
            />
          </div>
          <div className="space-y-2 rounded-xl border border-white/10 bg-white/[0.03] p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-white/80">status checks</span>
              <Switch
                checked={draft.statusCheck}
                onCheckedChange={(checked) => onChange({ statusCheck: checked })}
              />
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-white/80">hide label</span>
              <Switch
                checked={draft.hideLabel}
                onCheckedChange={(checked) => onChange({ hideLabel: checked })}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between border-t border-white/10 px-5 py-3">
        <Button variant="destructive" size="sm" type="button" className="gap-1.5">
          <Trash2 className="h-3.5 w-3.5" />
          Delete
        </Button>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" type="button">
            Cancel
          </Button>
          <Button size="sm" type="button">
            Save
          </Button>
        </div>
      </div>
    </div>
  );
}

/**
 * Option B: Focused single-column modal with progressive-disclosure tabs.
 */
export function EditLinkModalOptionB({ draft, onChange }: VariantProps) {
  const [tab, setTab] = useState("general");

  return (
    <div className="mx-auto w-full max-w-lg overflow-hidden rounded-2xl frosted text-foreground shadow-2xl">
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
        <h3 className="text-base font-semibold">Edit Link</h3>
        <button
          type="button"
          aria-label="Close"
          className="flex h-7 w-7 items-center justify-center rounded-md text-white/55 transition-colors hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="border-b border-white/10 px-5 py-2.5">
        <SlidingPillTabs
          listLabel="Edit link sections"
          value={tab}
          onValueChange={setTab}
          tabs={[
            { value: "general", label: "General" },
            { value: "appearance", label: "Appearance" },
            { value: "routing", label: "URLs & Checks" },
          ]}
        />
      </div>

      <div className="min-h-[240px] space-y-4 p-5">
        {tab === "general" && (
          <>
            <div className="space-y-1.5">
              <Label htmlFor="opt-b-name" className="text-xs text-white/70">
                name
              </Label>
              <Input
                id="opt-b-name"
                value={draft.name}
                onChange={(e) => onChange({ name: e.target.value })}
                className="frosted"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="opt-b-url" className="text-xs text-white/70">
                url
              </Label>
              <Input
                id="opt-b-url"
                value={draft.url}
                onChange={(e) => onChange({ url: e.target.value })}
                className="frosted font-mono text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="opt-b-group" className="text-xs text-white/70">
                  group
                </Label>
                <select
                  id="opt-b-group"
                  value={draft.group}
                  onChange={(e) => onChange({ group: e.target.value })}
                  className="h-9 w-full rounded-md border border-white/15 bg-black/30 px-2.5 text-sm text-white outline-none focus:border-primary"
                >
                  {EDIT_LINK_GROUPS.map((g) => (
                    <option key={g} value={g} className="bg-neutral-900">
                      {g}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="opt-b-folder" className="text-xs text-white/70">
                  folder
                </Label>
                <Input
                  id="opt-b-folder"
                  value={draft.folder}
                  onChange={(e) => onChange({ folder: e.target.value })}
                  placeholder="optional"
                  className="frosted"
                />
              </div>
            </div>
          </>
        )}

        {tab === "appearance" && (
          <div className="space-y-4">
            <div className="flex items-center justify-center rounded-xl border border-white/10 bg-black/20 p-4">
              <LinkTileVariantB
                link={{
                  id: "link-edit-demo",
                  name: draft.name,
                  title: draft.name,
                  url: draft.url,
                  iconUrl: draft.iconUrl,
                  statusCheck: draft.statusCheck,
                }}
                style={draft.tileStyle}
                config={DEFAULT_TILE_PROPOSAL_CONFIG}
                editMode
                alwaysShowControls
                labelHidden={draft.hideLabel}
                onToggleLabelHidden={() => onChange({ hideLabel: !draft.hideLabel })}
                onChangeStyle={(next) => onChange({ tileStyle: next })}
                monitoringDetails={MONITORING_PREVIEW}
                navigate={() => {}}
              />
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              {EDIT_LINK_ICON_CHOICES.map((choice) => {
                const active = draft.iconUrl === choice.url;
                return (
                  <button
                    key={choice.name}
                    type="button"
                    title={choice.name}
                    onClick={() => onChange({ iconUrl: choice.url })}
                    className={`flex h-9 w-9 items-center justify-center rounded-lg border p-1.5 transition-colors ${
                      active
                        ? "border-primary bg-primary/15"
                        : "border-white/10 bg-white/5 hover:bg-white/10"
                    }`}
                  >
                    <img
                      src={choice.url.replace(/^url:/, "")}
                      alt={choice.name}
                      className="h-full w-full object-contain"
                    />
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {tab === "routing" && (
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-xs text-white/70">secondary urls</Label>
                <button
                  type="button"
                  className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                >
                  <Plus className="h-3 w-3" />
                  add url
                </button>
              </div>
              {EDIT_LINK_SECONDARY_URLS.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-white">{entry.name}</div>
                    <div className="truncate font-mono text-[11px] text-white/50">{entry.url}</div>
                  </div>
                  <span className="shrink-0 rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-white/70">
                    {entry.rule}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] p-3 text-xs">
              <div>
                <div className="font-medium text-white">status checks</div>
                <div className="text-white/50">show health dot on the top-right corner</div>
              </div>
              <Switch
                checked={draft.statusCheck}
                onCheckedChange={(checked) => onChange({ statusCheck: checked })}
              />
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between border-t border-white/10 px-5 py-3">
        <Button variant="destructive" size="sm" type="button">
          Delete
        </Button>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" type="button">
            Cancel
          </Button>
          <Button size="sm" type="button">
            Save
          </Button>
        </div>
      </div>
    </div>
  );
}

/**
 * Option D: URL-first 2-column layout — live preview tile on the left,
 * URL with inline group/folder picker on top right, icon + title underneath,
 * and concise monitoring toggle with post-save note.
 */
const INITIAL_TARGET_GROUPS = [
  {
    name: "Infrastructure",
    options: [
      { key: "group:Infrastructure", group: "Infrastructure", folder: "", label: "Infrastructure", depth: 0, icon: "fa6-solid:server" },
      { key: "folder:Infrastructure/Core", group: "Infrastructure", folder: "Core", label: "Core", depth: 1, icon: "fa6-solid:folder-open" },
      { key: "folder:Infrastructure/Network", group: "Infrastructure", folder: "Network", label: "Network", depth: 1, icon: "fa6-solid:folder-open" },
    ],
  },
  {
    name: "Media",
    options: [
      { key: "group:Media", group: "Media", folder: "", label: "Media", depth: 0, icon: "fa6-solid:film" },
      { key: "folder:Media/Media Stack", group: "Media", folder: "Media Stack", label: "Media Stack", depth: 1, icon: "fa6-solid:folder-open" },
    ],
  },
  {
    name: "Monitoring",
    options: [
      { key: "group:Monitoring", group: "Monitoring", folder: "", label: "Monitoring", depth: 0, icon: "fa6-solid:chart-line" },
    ],
  },
  {
    name: "Tools",
    options: [
      { key: "group:Tools", group: "Tools", folder: "", label: "Tools", depth: 0, icon: "fa6-solid:wrench" },
    ],
  },
];

export function EditLinkModalOptionD({ draft, onChange }: VariantProps) {
  const [iconMenuOpen, setIconMenuOpen] = useState(false);
  const [targetOpen, setTargetOpen] = useState(false);
  const [targetGroups, setTargetGroups] = useState(INITIAL_TARGET_GROUPS);
  const [creatingInGroup, setCreatingInGroup] = useState<string | null>(null);
  const [newFolderName, setNewFolderName] = useState("");
  const [creatingGroup, setCreatingGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [commandValue, setCommandValue] = useState("");
  const [secondaryUrls, setSecondaryUrls] = useState<
    Array<{ id: string; scope: string; url: string }>
  >([]);
  const [openScopeId, setOpenScopeId] = useState<string | null>(null);
  const [editingScopeId, setEditingScopeId] = useState<string | null>(null);
  const [editingScopeDraft, setEditingScopeDraft] = useState("");
  const [customScopes, setCustomScopes] = useState<string[]>([]);

  const presetScopes = ["Local", "LAN", "Tailscale", "Public"];
  const allScopeOptions = [...presetScopes, ...customScopes];

  const commitScopeEdit = (rowId: string) => {
    const trimmed = editingScopeDraft.trim();
    if (trimmed) {
      setSecondaryUrls((prev) =>
        prev.map((row) => (row.id === rowId ? { ...row, scope: trimmed } : row)),
      );
      if (
        !allScopeOptions.some((opt) => opt.toLowerCase() === trimmed.toLowerCase())
      ) {
        setCustomScopes((prev) => [...prev, trimmed]);
      }
    }
    setEditingScopeId(null);
    setEditingScopeDraft("");
  };

  const confirmCreateGroup = () => {
    const trimmed = newGroupName.trim();
    if (!trimmed) {
      setCreatingGroup(false);
      return;
    }
    setTargetGroups((prev) => {
      if (prev.some((g) => g.name.toLowerCase() === trimmed.toLowerCase())) return prev;
      return [
        ...prev,
        {
          name: trimmed,
          options: [
            {
              key: `group:${trimmed}`,
              group: trimmed,
              folder: "",
              label: trimmed,
              depth: 0,
              icon: "fa6-solid:layer-group",
            },
          ],
        },
      ];
    });
    onChange({ group: trimmed, folder: "" });
    setCreatingGroup(false);
    setNewGroupName("");
    setTargetOpen(false);
  };

  const activeTargetKey = draft.folder
    ? `folder:${draft.group}/${draft.folder}`
    : `group:${draft.group}`;
  const selectedTarget =
    targetGroups.flatMap((g) => g.options).find((o) => o.key === activeTargetKey) ?? null;

  const startCreateFolder = (groupName: string) => {
    setCreatingInGroup(groupName);
    setNewFolderName("");
    setCommandValue("");
  };

  const confirmCreateFolder = (groupName: string) => {
    const trimmed = newFolderName.trim();
    if (!trimmed) {
      setCreatingInGroup(null);
      return;
    }
    const key = `folder:${groupName}/${trimmed}`;
    setTargetGroups((prev) =>
      prev.map((g) => {
        if (g.name !== groupName) return g;
        if (g.options.some((o) => o.key === key)) return g;
        const rootOptions = g.options.filter((o) => o.depth === 0);
        const folderOptions = [
          ...g.options.filter((o) => o.depth > 0),
          {
            key,
            group: groupName,
            folder: trimmed,
            label: trimmed,
            depth: 1,
            icon: "fa6-solid:folder-open",
          },
        ].sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: "base" }));
        return {
          ...g,
          options: [...rootOptions, ...folderOptions],
        };
      }),
    );
    onChange({ group: groupName, folder: trimmed });
    setCreatingInGroup(null);
    setNewFolderName("");
    setTargetOpen(false);
  };

  return (
    <div className="mx-auto w-full max-w-2xl overflow-hidden rounded-2xl frosted text-foreground shadow-2xl">
      {/* Minimal header */}
      <div className="flex items-center justify-between px-5 pt-4 pb-1">
        <h3 className="text-base font-semibold">Edit Link</h3>
        <button
          type="button"
          aria-label="Close"
          className="flex h-7 w-7 items-center justify-center rounded-md text-white/55 transition-colors hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Two-column body: live preview left, URL-first form right */}
      <div className="grid gap-6 p-5 sm:grid-cols-[176px_minmax(0,1fr)] sm:items-center">
        {/* Left: Live preview (borderless, no nested card) */}
        <div className="flex flex-col items-center justify-center gap-2 py-2 sm:border-r sm:border-white/10 sm:pr-6">
          <LinkTileVariantB
            link={{
              id: "link-edit-demo",
              name: draft.name,
              title: draft.name,
              url: draft.url,
              iconUrl: draft.iconUrl,
              statusCheck: draft.statusCheck && draft.showStatusDot,
            }}
            style={draft.tileStyle}
            config={DEFAULT_TILE_PROPOSAL_CONFIG}
            editMode
            alwaysShowControls
            labelHidden={draft.hideLabel}
            onToggleLabelHidden={() => onChange({ hideLabel: !draft.hideLabel })}
            onChangeStyle={(next) => onChange({ tileStyle: next })}
            monitoringDetails={MONITORING_PREVIEW}
            navigate={() => {}}
          />
          <span className="font-mono text-[10px] text-white/40">{draft.tileStyle}</span>
        </div>

        {/* Right: URL-first form */}
        <div className="space-y-4">
          {/* Primary URL input with inline group/folder picker on the right */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="opt-d-url" className="text-xs text-white/70">
                URL
              </Label>
              <button
                type="button"
                aria-label="Add secondary URL"
                title="Add secondary URL"
                onClick={() =>
                  setSecondaryUrls((prev) => [
                    ...prev,
                    { id: `sec-${Date.now()}-${prev.length}`, scope: "Local", url: "" },
                  ])
                }
                className="flex h-5 w-5 items-center justify-center rounded text-white/55 transition-colors hover:bg-white/10 hover:text-white"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="flex h-10 items-center gap-1 rounded-lg border border-white/15 bg-black/30 pl-3 pr-1 transition-colors focus-within:border-primary">
              <input
                id="opt-d-url"
                type="url"
                value={draft.url}
                onChange={(e) => onChange({ url: e.target.value })}
                placeholder="https://service.local"
                className="min-w-0 flex-1 bg-transparent font-mono text-xs text-white outline-none placeholder:text-white/35"
              />
              <div className="flex shrink-0 items-center border-l border-white/10 pl-1.5">
                <Popover open={targetOpen} onOpenChange={setTargetOpen}>
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      role="combobox"
                      aria-expanded={targetOpen}
                      aria-label="Select list or folder"
                      className="inline-flex max-w-[140px] items-center gap-1.5 rounded-md px-1.5 py-1 text-xs font-medium text-white/85 transition-colors hover:bg-white/10 hover:text-white"
                    >
                      <AppIcon
                        source={selectedTarget?.icon || "fa6-solid:folder-open"}
                        alt={selectedTarget?.label || draft.group}
                        className="h-3.5 w-3.5 shrink-0"
                        monoClassName="bg-foreground"
                        imageClassName="object-contain"
                      />
                      <span className="truncate">
                        {selectedTarget ? selectedTarget.label : draft.group}
                      </span>
                      <ChevronsUpDown className="h-3 w-3 shrink-0 opacity-50" />
                    </button>
                  </PopoverTrigger>
                  <PopoverContent align="end" className="frosted text-foreground w-64 p-0">
                    <Command
                      value={commandValue}
                      onValueChange={(next) => {
                        if (!creatingInGroup) setCommandValue(next);
                      }}
                      className="text-foreground"
                    >
                      <CommandInput
                        placeholder="Search lists or folders..."
                        className="h-9"
                        onFocus={() => {
                          if (creatingInGroup) setCreatingInGroup(null);
                        }}
                      />
                      <CommandList className="max-h-72">
                        <CommandEmpty>No destinations found.</CommandEmpty>
                        {targetGroups.map((group) => {
                          const rootOption = group.options.find((o) => o.depth === 0);
                          const folderOptions = group.options.filter((o) => o.depth > 0);
                          const isRootSelected = draft.group === group.name && !draft.folder;
                          const selectRoot = () => {
                            onChange({ group: group.name, folder: "" });
                            setCreatingInGroup(null);
                            setTargetOpen(false);
                          };

                          return (
                            <CommandGroup key={group.name} className="text-foreground">
                              {/* Selectable group subheading — replaces the duplicate root row */}
                              <div className="flex items-center justify-between gap-1.5 px-1 py-1">
                                <button
                                  type="button"
                                  onMouseDown={(e) => e.stopPropagation()}
                                  onClick={selectRoot}
                                  title={`Save directly in ${group.name} (no folder)`}
                                  className={cn(
                                    "flex min-w-0 flex-1 items-center gap-2 rounded-md px-1.5 py-1 text-left text-xs font-medium transition-colors",
                                    isRootSelected
                                      ? "text-foreground"
                                      : "text-foreground/80 hover:bg-white/[0.05] hover:text-foreground",
                                  )}
                                >
                                  <AppIcon
                                    source={rootOption?.icon || "fa6-solid:layer-group"}
                                    alt={group.name}
                                    className="h-4 w-4 shrink-0 opacity-85"
                                    monoClassName="bg-foreground"
                                    imageClassName="object-contain"
                                  />
                                  <span className="truncate">{group.name}</span>
                                  {isRootSelected && (
                                    <Check className="ml-auto h-3.5 w-3.5 shrink-0 opacity-90" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  aria-label={`New folder in ${group.name}`}
                                  title={`New folder in ${group.name}`}
                                  onMouseDown={(e) => e.stopPropagation()}
                                  onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    startCreateFolder(group.name);
                                  }}
                                  className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-white/55 transition-colors hover:bg-white/15 hover:text-white"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                </button>
                              </div>

                              <div className="ml-[17px] border-l border-white/12 pl-2">
                                {creatingInGroup === group.name && (
                                  <div className="flex items-center gap-2 px-2 py-1.5">
                                    <AppIcon
                                      source="fa6-regular:folder"
                                      alt="New folder"
                                      className="h-4 w-4 shrink-0 opacity-85"
                                      monoClassName="bg-foreground"
                                      imageClassName="object-contain"
                                    />
                                    <input
                                      autoFocus
                                      type="text"
                                      value={newFolderName}
                                      onChange={(e) => setNewFolderName(e.target.value)}
                                      onKeyDown={(e) => {
                                        e.stopPropagation();
                                        if (e.key === "Enter") {
                                          e.preventDefault();
                                          confirmCreateFolder(group.name);
                                        } else if (e.key === "Escape") {
                                          e.preventDefault();
                                          setCreatingInGroup(null);
                                          setNewFolderName("");
                                        }
                                      }}
                                      placeholder="Name"
                                      aria-label={`New folder name in ${group.name}`}
                                      className="min-w-0 flex-1 border-b border-muted-foreground/30 bg-transparent pb-0.5 text-sm text-foreground outline-none placeholder:text-muted-foreground/60 focus:border-muted-foreground/45"
                                    />
                                    <button
                                      type="button"
                                      aria-label="Confirm new folder"
                                      title="Create folder"
                                      onClick={(e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        confirmCreateFolder(group.name);
                                      }}
                                      className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-white/80 transition-colors hover:bg-white/15 hover:text-white"
                                    >
                                      <Check className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                )}
                                {folderOptions.map((option) => (
                                  <CommandItem
                                    key={option.key}
                                    value={`${group.name} ${option.label}`}
                                    onSelect={() => {
                                      onChange({ group: option.group, folder: option.folder });
                                      setCreatingInGroup(null);
                                      setTargetOpen(false);
                                    }}
                                    className={cn(
                                      "gap-2",
                                      creatingInGroup !== null &&
                                        "data-[selected=true]:bg-transparent data-[selected=true]:text-foreground",
                                    )}
                                  >
                                    <span className="inline-flex min-w-0 items-center gap-2">
                                      <AppIcon
                                        source={option.icon}
                                        alt={option.label}
                                        className="h-4 w-4 shrink-0"
                                        monoClassName="bg-foreground"
                                        imageClassName="object-contain"
                                      />
                                      <span className="truncate">{option.label}</span>
                                    </span>
                                    <Check
                                      className={cn(
                                        "ml-auto h-3.5 w-3.5",
                                        activeTargetKey === option.key ? "opacity-100" : "opacity-0",
                                      )}
                                    />
                                  </CommandItem>
                                ))}
                              </div>
                            </CommandGroup>
                          );
                        })}
                      </CommandList>
                      <div className="border-t border-white/10 p-1">
                        {creatingGroup ? (
                          <div className="flex items-center gap-2 px-2 py-1.5">
                            <AppIcon
                              source="fa6-solid:layer-group"
                              alt="New group"
                              className="h-4 w-4 shrink-0 opacity-85"
                              monoClassName="bg-foreground"
                              imageClassName="object-contain"
                            />
                            <input
                              autoFocus
                              type="text"
                              value={newGroupName}
                              onChange={(e) => setNewGroupName(e.target.value)}
                              onKeyDown={(e) => {
                                e.stopPropagation();
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  confirmCreateGroup();
                                } else if (e.key === "Escape") {
                                  e.preventDefault();
                                  setCreatingGroup(false);
                                  setNewGroupName("");
                                }
                              }}
                              placeholder="Group name"
                              aria-label="New group name"
                              className="min-w-0 flex-1 border-b border-muted-foreground/30 bg-transparent pb-0.5 text-sm text-foreground outline-none placeholder:text-muted-foreground/60 focus:border-muted-foreground/45"
                            />
                            <button
                              type="button"
                              aria-label="Confirm new group"
                              title="Create group"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                confirmCreateGroup();
                              }}
                              className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-white/80 transition-colors hover:bg-white/15 hover:text-white"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onMouseDown={(e) => e.stopPropagation()}
                            onClick={() => {
                              setCreatingInGroup(null);
                              setCommandValue("");
                              setCreatingGroup(true);
                              setNewGroupName("");
                            }}
                            className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs font-medium text-white/70 transition-colors hover:bg-white/10 hover:text-white"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>New group</span>
                          </button>
                        )}
                      </div>
                    </Command>
                  </PopoverContent>
                </Popover>
              </div>
            </div>

            {secondaryUrls.map((entry) => {
              const isEditingScope = editingScopeId === entry.id;
              return (
                <div
                  key={entry.id}
                  className="flex h-10 items-center gap-1.5 rounded-lg border border-white/15 bg-black/30 px-1.5 transition-colors focus-within:border-primary"
                >
                  <div className="flex shrink-0 items-center gap-0.5 border-r border-white/10 pr-1.5">
                    {!isEditingScope && (
                      <button
                        type="button"
                        aria-label="Edit secondary URL label"
                        title="Edit label"
                        onClick={() => {
                          setOpenScopeId(null);
                          setEditingScopeId(entry.id);
                          setEditingScopeDraft(entry.scope);
                        }}
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-white/45 transition-colors hover:bg-white/10 hover:text-white"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                    )}
                    {isEditingScope ? (
                      <input
                        autoFocus
                        type="text"
                        value={editingScopeDraft}
                        onChange={(e) => setEditingScopeDraft(e.target.value)}
                        onBlur={() => commitScopeEdit(entry.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            commitScopeEdit(entry.id);
                          } else if (e.key === "Escape") {
                            e.preventDefault();
                            setEditingScopeId(null);
                            setEditingScopeDraft("");
                          }
                        }}
                        aria-label="Custom secondary URL label"
                        className="h-7 w-20 rounded bg-white/5 px-1.5 text-xs font-medium text-foreground outline-none focus:ring-1 focus:ring-white/25"
                      />
                    ) : (
                      <Popover
                        open={openScopeId === entry.id}
                        onOpenChange={(open) => setOpenScopeId(open ? entry.id : null)}
                      >
                        <PopoverTrigger asChild>
                          <button
                            type="button"
                            aria-label="Select secondary URL label"
                            className="inline-flex h-7 items-center gap-1 rounded px-1.5 text-xs font-medium text-white/85 transition-colors hover:bg-white/10 hover:text-white"
                          >
                            <span className="max-w-[76px] truncate">{entry.scope}</span>
                            <ChevronDown className="h-3 w-3 shrink-0 opacity-60" />
                          </button>
                        </PopoverTrigger>
                        <PopoverContent align="start" className="frosted text-foreground w-40 p-1">
                          {allScopeOptions.map((option) => (
                            <button
                              key={option}
                              type="button"
                              onClick={() => {
                                setSecondaryUrls((prev) =>
                                  prev.map((row) =>
                                    row.id === entry.id ? { ...row, scope: option } : row,
                                  ),
                                );
                                setOpenScopeId(null);
                              }}
                              className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-xs text-foreground transition-colors hover:bg-white/10"
                            >
                              <span className="truncate">{option}</span>
                              {entry.scope === option && (
                                <Check className="h-3 w-3 shrink-0 opacity-90" />
                              )}
                            </button>
                          ))}
                        </PopoverContent>
                      </Popover>
                    )}
                  </div>
                  <input
                    type="url"
                    value={entry.url}
                    onChange={(e) =>
                      setSecondaryUrls((prev) =>
                        prev.map((row) =>
                          row.id === entry.id ? { ...row, url: e.target.value } : row,
                        ),
                      )
                    }
                    placeholder="https://pve.local:8006"
                    className="min-w-0 flex-1 bg-transparent font-mono text-xs text-white outline-none placeholder:text-white/35"
                  />
                  <button
                    type="button"
                    aria-label="Remove secondary URL"
                    title="Remove URL"
                    onClick={() =>
                      setSecondaryUrls((prev) => prev.filter((row) => row.id !== entry.id))
                    }
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-white/45 transition-colors hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Icon + Title row directly below URL */}
          <div className="relative flex items-end gap-2.5">
            <div className="space-y-1.5">
              <Label className="text-xs text-white/70">Icon</Label>
              <button
                type="button"
                onClick={() => setIconMenuOpen((open) => !open)}
                title="Change icon"
                aria-label="Change icon"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-black/30 p-2 transition-colors hover:border-white/30 hover:bg-white/10"
              >
                <img
                  src={draft.iconUrl.replace(/^url:/, "")}
                  alt={draft.name}
                  className="h-full w-full object-contain"
                />
              </button>
            </div>

            {iconMenuOpen && (
              <div className="absolute left-0 top-full z-20 mt-1.5 flex gap-1.5 rounded-xl border border-white/15 bg-neutral-950/95 p-2 shadow-xl backdrop-blur-md">
                {EDIT_LINK_ICON_CHOICES.map((choice) => {
                  const active = draft.iconUrl === choice.url;
                  return (
                    <button
                      key={choice.name}
                      type="button"
                      title={choice.name}
                      onClick={() => {
                        onChange({ iconUrl: choice.url });
                        setIconMenuOpen(false);
                      }}
                      className={`flex h-8 w-8 items-center justify-center rounded-lg border p-1 transition-colors ${
                        active
                          ? "border-primary bg-primary/15"
                          : "border-white/10 bg-white/5 hover:bg-white/10"
                      }`}
                    >
                      <img
                        src={choice.url.replace(/^url:/, "")}
                        alt={choice.name}
                        className="h-full w-full object-contain"
                      />
                    </button>
                  );
                })}
              </div>
            )}

            <div className="min-w-0 flex-1 space-y-1.5">
              <Label htmlFor="opt-d-name" className="text-xs text-white/70">
                Title
              </Label>
              <Input
                id="opt-d-name"
                value={draft.name}
                onChange={(e) => onChange({ name: e.target.value })}
                placeholder="Proxmox VE"
                className="h-10 frosted"
              />
            </div>
          </div>

          {/* Enable monitoring & status dot toggles (flat hairline, no nested card) */}
          <div className="space-y-3 border-t border-white/10 pt-3.5">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-medium text-white/90">Enable monitoring</span>
              <Switch
                checked={draft.statusCheck}
                onCheckedChange={(checked) => onChange({ statusCheck: checked })}
              />
            </div>
            <div className="space-y-1.5">
              <div
                aria-disabled={!draft.statusCheck}
                className={cn(
                  "flex items-center justify-between gap-3 transition-opacity",
                  !draft.statusCheck && "cursor-not-allowed opacity-45",
                )}
              >
                <span
                  className={cn(
                    "text-sm font-medium",
                    draft.statusCheck ? "text-white/90" : "text-white/50",
                  )}
                >
                  Show monitoring status dot
                </span>
                <Switch
                  checked={draft.statusCheck && draft.showStatusDot}
                  disabled={!draft.statusCheck}
                  onCheckedChange={(checked) => onChange({ showStatusDot: checked })}
                />
              </div>
              <p className="text-[11px] leading-snug text-white/50">
                Custom monitoring properties can be set in monitoring properties after saving.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between px-5 pt-1 pb-4">
        <Button variant="destructive" size="sm" type="button" className="gap-1.5">
          <Trash2 className="h-3.5 w-3.5" />
          Delete
        </Button>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" type="button">
            Cancel
          </Button>
          <Button size="sm" type="button">
            Save
          </Button>
        </div>
      </div>
    </div>
  );
}

/**
 * Option C: Split inspector — left live tile canvas with corner drag handle, right clean form.
 */
export function EditLinkModalOptionC({ draft, onChange }: VariantProps) {
  return (
    <div className="mx-auto grid w-full max-w-3xl overflow-hidden rounded-2xl frosted text-foreground shadow-2xl md:grid-cols-[240px_minmax(0,1fr)]">
      {/* Left live preview canvas */}
      <div className="flex flex-col items-center justify-between gap-6 border-b border-white/10 bg-black/25 p-5 md:border-b-0 md:border-r">
        <div className="flex w-full items-center justify-between text-[11px] text-white/50">
          <span>live preview</span>
          <span className="font-mono">{draft.tileStyle}</span>
        </div>

        <div className="my-auto py-4">
          <LinkTileVariantB
            link={{
              id: "link-edit-demo",
              name: draft.name,
              title: draft.name,
              url: draft.url,
              iconUrl: draft.iconUrl,
              statusCheck: draft.statusCheck && draft.showStatusDot,
            }}
            style={draft.tileStyle}
            config={DEFAULT_TILE_PROPOSAL_CONFIG}
            editMode
            alwaysShowControls
            labelHidden={draft.hideLabel}
            onToggleLabelHidden={() => onChange({ hideLabel: !draft.hideLabel })}
            onChangeStyle={(next) => onChange({ tileStyle: next })}
            monitoringDetails={MONITORING_PREVIEW}
            navigate={() => {}}
          />
        </div>

        <div className="flex w-full flex-col gap-2">
          <div className="flex flex-wrap justify-center gap-1.5">
            {EDIT_LINK_ICON_CHOICES.map((choice) => {
              const active = draft.iconUrl === choice.url;
              return (
                <button
                  key={choice.name}
                  type="button"
                  title={choice.name}
                  onClick={() => onChange({ iconUrl: choice.url })}
                  className={`flex h-7 w-7 items-center justify-center rounded-md border p-1 transition-colors ${
                    active
                      ? "border-primary bg-primary/15"
                      : "border-white/10 bg-white/5 hover:bg-white/10"
                  }`}
                >
                  <img
                    src={choice.url.replace(/^url:/, "")}
                    alt={choice.name}
                    className="h-full w-full object-contain"
                  />
                </button>
              );
            })}
          </div>
          <a
            href={draft.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center gap-1 text-[11px] text-white/50 transition-colors hover:text-white"
          >
            <ExternalLink className="h-3 w-3" />
            open url
          </a>
        </div>
      </div>

      {/* Right settings panel */}
      <div className="flex flex-col">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <h3 className="text-base font-semibold">Edit Link</h3>
          <button
            type="button"
            aria-label="Close"
            className="flex h-7 w-7 items-center justify-center rounded-md text-white/55 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 p-5">
          <div className="space-y-1.5">
            <Label htmlFor="opt-c-name" className="text-xs text-white/70">
              name
            </Label>
            <Input
              id="opt-c-name"
              value={draft.name}
              onChange={(e) => onChange({ name: e.target.value })}
              className="frosted"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="opt-c-url" className="text-xs text-white/70">
              url
            </Label>
            <Input
              id="opt-c-url"
              value={draft.url}
              onChange={(e) => onChange({ url: e.target.value })}
              className="frosted font-mono text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="opt-c-group" className="text-xs text-white/70">
                group
              </Label>
              <select
                id="opt-c-group"
                value={draft.group}
                onChange={(e) => onChange({ group: e.target.value })}
                className="h-9 w-full rounded-md border border-white/15 bg-black/30 px-2.5 text-sm text-white outline-none focus:border-primary"
              >
                {EDIT_LINK_GROUPS.map((g) => (
                  <option key={g} value={g} className="bg-neutral-900">
                    {g}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="opt-c-folder" className="text-xs text-white/70">
                folder
              </Label>
              <Input
                id="opt-c-folder"
                value={draft.folder}
                onChange={(e) => onChange({ folder: e.target.value })}
                placeholder="optional"
                className="frosted"
              />
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-white/10 pt-3 text-xs">
            <div className="flex items-center gap-2 text-white/80">
              <Icon icon="fa6-solid:heart-pulse" width={13} height={13} className="opacity-70" />
              <span>status checks</span>
            </div>
            <Switch
              checked={draft.statusCheck}
              onCheckedChange={(checked) => onChange({ statusCheck: checked })}
            />
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-white/10 px-5 py-3">
          <Button variant="destructive" size="sm" type="button">
            Delete
          </Button>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" type="button">
              Cancel
            </Button>
            <Button size="sm" type="button">
              Save
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
