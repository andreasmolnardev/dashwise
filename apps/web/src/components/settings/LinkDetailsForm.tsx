"use client";

import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import useAuth from "@/context/useAuth";
import { Button } from "@/components/ui/button";
import { Label } from "@radix-ui/react-label";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import {
  createHomeLinkGroupAction,
  createLinkItemAction,
  createLinksFolderAction,
  deleteLinkItemAction,
  getHomeLinkGroupsAction,
  getHomeLinksAction,
  updateHomeLinkItemAction
} from '@/lib/apiClient';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import IconPickerComponent, {
  IconResult,
  getIconifySlugFromUrl,
  getMonoIconReferenceFromUrl,
  getLocalIconSetFromUrl,
  loadIconCatalog,
} from "@/components/settings/IconPicker";
import AppIcon from "@dashwise/app-icon";
import { RadioGroup, RadioGroupItem } from "../ui/radio-group";
import { Switch } from "@/components/ui/switch";
import { faEllipsisV, faPaperclip } from "@fortawesome/free-solid-svg-icons";
import { Icon as Iconify } from "@iconify-icon/react";
import { Check, ChevronDown, ChevronsUpDown, CircleHelp, Pencil, Plus, Trash2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { LinkType, StatusCheckAuth, StatusCheckMethod } from "@dashwise/types/links";
import type { JsonValue } from "@dashwise/types/sdk";

interface SecondaryUrl {
  name: string;
  url: string;
  routingRule: string;
}

interface Icon {
  Name: string;
  Reference: string;
  SVG: "Yes" | "No";
  PNG: "Yes" | "No";
  Light: "Yes" | "No";
  Dark: "Yes" | "No";
  Category: string;
}

interface LinkDetailsFormProps {
  link?: LinkType;
  onClose?: () => void | Promise<void>;
  preselectOpenedGroup?: string;
  renderPreview?: (preview: {
    name: string;
    url: string;
    iconUrl: string;
    statusCheck: boolean;
  }) => React.ReactNode;
  onOptimisticSave?: (
    link: {
      id: string;
      title: string;
      url: string;
      iconUrl: string;
      collection: string;
      folder?: string;
      statusCheck?: boolean;
    },
    mode: "create" | "update",
  ) => void | (() => void);
}

export default function LinkDetailsForm({
  link,
  onClose,
  preselectOpenedGroup,
  renderPreview,
  onOptimisticSave,
}: LinkDetailsFormProps) {
  const { user, token, withAuth, updateUserProperty } = useAuth();

  const [linkGroups, setLinkGroups] = useState<string[]>([]);
  const [foldersByGroup, setFoldersByGroup] = useState<Record<string, string[]>>({});
  const [groupFolderIds, setGroupFolderIds] = useState<Record<string, { listId: string; folderId: string }>>({});
  const [linkGroupOpen, setLinkGroupOpen] = useState(false);
  const [linkGroupInput, setLinkGroupInput] = useState("");
  const [creatingInGroup, setCreatingInGroup] = useState<string | null>(null);
  const [newFolderName, setNewFolderName] = useState("");
  const [creatingGroupInline, setCreatingGroupInline] = useState(false);
  const [newGroupNameInline, setNewGroupNameInline] = useState("");
  const [commandValue, setCommandValue] = useState("");
  const [openScopeIdx, setOpenScopeIdx] = useState<number | null>(null);
  const [editingScopeIdx, setEditingScopeIdx] = useState<number | null>(null);
  const [editingScopeDraft, setEditingScopeDraft] = useState("");
  const [customScopes, setCustomScopes] = useState<string[]>([]);
  const [showStatusDot, setShowStatusDot] = useState<boolean>(() => {
    if (!link?.id) return true;
    const override = user?.linkViewPreferences?.tileOverrides?.[link.id];
    return override?.showStatusDot !== false;
  });
  const [creatingLinkGroup, setCreatingLinkGroup] = useState(false);

  const [name, setName] = useState("");
  const [linkId, setLinkId] = useState(() => link?.id || generateRandomId());
  const [url, setUrl] = useState("");
  const [secondaryUrls, setSecondaryUrls] = useState<SecondaryUrl[]>([]);
  const [secondaryUrlsExpanded, setSecondaryUrlsExpanded] = useState(false);
  const [icon, setIcon] = useState<IconResult | null>(null);
  const [linkGroup, setLinkGroup] = useState(() => preselectOpenedGroup || link?.linkGroup || link?.collection || "");
  const [folder, setFolder] = useState(() => link?.folder || "");
  const [statusCheck, setStatusCheck] = useState(false);
  const [statusCheckEndpoint, setStatusCheckEndpoint] = useState("");
  const [statusCheckMethod, setStatusCheckMethod] = useState<StatusCheckMethod>("GET");
  const [statusCheckAuthType, setStatusCheckAuthType] = useState<"none" | "bearer" | "basic" | "header">("none");
  const [bearerToken, setBearerToken] = useState("");
  const [basicUsername, setBasicUsername] = useState("");
  const [basicPassword, setBasicPassword] = useState("");
  const [customHeaderName, setCustomHeaderName] = useState("");
  const [customHeaderValue, setCustomHeaderValue] = useState("");
  const [statusCheckShowAsUpRaw, setStatusCheckShowAsUpRaw] = useState("200,201,202,204,301,302,304");
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [iconEdited, setIconEdited] = useState(false);
  const [icons, setIcons] = useState<Icon[]>([]);
  const [open, setOpen] = useState(false);

  const isEditing = Boolean(link?.id);
  const missingCreateLinkGroup = !isEditing && !linkGroup.trim();

  // Load link groups and existing folders per group
  useEffect(() => {
    withAuth(async (auth) => {
      const [groupsData, homeLinks] = await Promise.all([
        getHomeLinkGroupsAction(auth),
        getHomeLinksAction(auth).catch(() => []),
      ]);
      const groups = Array.isArray(groupsData) ? groupsData : [];
      setLinkGroups(groups);
      if (Array.isArray(homeLinks)) {
        const nextFolders: Record<string, Set<string>> = {};
        const nextGroupIds: Record<string, { listId: string; folderId: string }> = {};
        for (const item of homeLinks as Array<Record<string, unknown>>) {
          const col = String(item.collection || "").trim();
          const fld = String(item.folder || "").trim();
          if (col && fld) {
            if (!nextFolders[col]) nextFolders[col] = new Set();
            nextFolders[col].add(fld);
          }
          if (col && typeof item.collectionId === "string" && typeof item.folderId === "string" && !fld) {
            nextGroupIds[col] = { listId: item.collectionId, folderId: item.folderId };
          }
        }
        setFoldersByGroup(
          Object.fromEntries(
            Object.entries(nextFolders).map(([k, set]) => [
              k,
              Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" })),
            ]),
          ),
        );
        setGroupFolderIds(nextGroupIds);
      }
    }).catch(console.error);
  }, [withAuth]);

  // Load icons
  useEffect(() => {
    void loadIconCatalog()
      .then((data) => setIcons(data))
      .catch(console.error);
  }, []);

  // Prefill group
  useEffect(() => {
    if (link?.linkGroup) {
      setLinkGroup(link.linkGroup);
    }
    if (Array.isArray((link as any)?.secondaryUrls)) {
      setSecondaryUrls((link as any).secondaryUrls);
      setSecondaryUrlsExpanded((link as any).secondaryUrls.length > 0);
    } else {
      setSecondaryUrls([]);
      setSecondaryUrlsExpanded(false);
    }
    if ((link as any)?.folder) {
      setFolder((link as any).folder);
    }
    if ((link as any)?.statusCheck) {
      setStatusCheck(Boolean((link as any).statusCheck));
    }
    const statusCheckEndpointFromLink = (link as any)?.statusCheckEndpoint;
    if (typeof statusCheckEndpointFromLink === "string") {
      setStatusCheckEndpoint(statusCheckEndpointFromLink);
    }

    const statusCheckMethodFromLink = (link as any)?.statusCheckMethod;
    if (typeof statusCheckMethodFromLink === "string") {
      setStatusCheckMethod(statusCheckMethodFromLink as StatusCheckMethod);
    }

    const statusCheckShowAsUpFromLink = (link as any)?.statusCheckShowAsUp;
    if (Array.isArray(statusCheckShowAsUpFromLink) && statusCheckShowAsUpFromLink.length > 0) {
      setStatusCheckShowAsUpRaw(
        statusCheckShowAsUpFromLink
          .map((code: unknown) => Number(code))
          .filter((code: number) => Number.isInteger(code) && code > 0)
          .join(",")
      );
    }

    const statusCheckAuth = parseStatusCheckAuth((link as any)?.statusCheckAuth);
    if (statusCheckAuth?.type === "bearer") {
      setStatusCheckAuthType("bearer");
      setBearerToken(statusCheckAuth.token ?? "");
    } else if (statusCheckAuth?.type === "basic") {
      setStatusCheckAuthType("basic");
      setBasicUsername(statusCheckAuth.username ?? "");
      setBasicPassword(statusCheckAuth.password ?? "");
    } else if (statusCheckAuth?.type === "header") {
      setStatusCheckAuthType("header");
      setCustomHeaderName(statusCheckAuth.name ?? "");
      setCustomHeaderValue(statusCheckAuth.value ?? "");
    }
  }, [link]);

  const iconRequestId = useRef(0);

  const handleNameBlur = async () => {
    if (iconEdited) return;

    const nameSnapshot = name;
    const urlSnapshot = url;
    const reqId = ++iconRequestId.current;

    const result = await getIcon(nameSnapshot, urlSnapshot);

    if (reqId !== iconRequestId.current) return;
    if (nameSnapshot !== name || urlSnapshot !== url) return;

    if (result) {
      setIcon(result);
      const hidden = document.querySelector<HTMLInputElement>('input[name="icon"]');
      if (hidden) hidden.value = String(result.url);
    }
  };

  const handleUrlBlur = async () => {
    if (iconEdited) return;

    const nameSnapshot = name;
    const urlSnapshot = url;
    const reqId = ++iconRequestId.current;

    const result = await getIcon(nameSnapshot, urlSnapshot);

    if (reqId !== iconRequestId.current) return;
    if (nameSnapshot !== name || urlSnapshot !== url) return;

    if (result) {
      setIcon(result);
      const hidden = document.querySelector<HTMLInputElement>('input[name="icon"]');
      if (hidden) hidden.value = String(result.url);
    }
  };

  useEffect(() => {
    const initialName = link?.name || link?.title;
    const initialIcon = link?.icon || link?.iconUrl;

    if (initialName && link?.url && initialIcon) {
      setName(initialName);
      setUrl(link.url);
      const iconifySlug = getIconifySlugFromUrl(initialIcon);
      const monoReference = getMonoIconReferenceFromUrl(initialIcon);
      const localIconSet = getLocalIconSetFromUrl(initialIcon);

      setIcon(
        iconifySlug
          ? { url: iconifySlug, iconSet: "custom", name: iconifySlug }
          : {
            url: initialIcon,
            iconSet: localIconSet ?? (monoReference ? "mono" : "default"),
          }
      );
      setIconEdited(true);
    }
  }, [link]);

  const saveLink = async () => {
    if (!token) throw new Error("Not authenticated");
    if (missingCreateLinkGroup) throw new Error("Choose or create a link group");

    const payload: any = {
      title: name,
      url,
      iconUrl: icon?.url ?? "",
      linkGroup,
      folder,
      statusCheck,
      secondaryUrls: secondaryUrls.filter((entry) => entry.url.trim() && entry.routingRule.trim()),
    };

    if (isEditing && link?.id) {
      return withAuth((auth) => updateHomeLinkItemAction(auth, link.id!, payload));
    } else {
      return withAuth((auth) => createLinkItemAction(auth, payload));
    }
  };

  const filteredLinkGroups = linkGroupInput
    ? linkGroups.filter((group) =>
      group.toLowerCase().includes(linkGroupInput.toLowerCase())
    )
    : linkGroups;

  const handleSelectLinkGroup = async (value: string) => {
    const existing = linkGroups.find(
      (group) => group.toLowerCase() === value.toLowerCase()
    );
    if (existing) {
      setLinkGroup(existing);
      setLinkGroupOpen(false);
      return;
    }

    const nextName = value.trim();
    if (!nextName) return;

    try {
      setCreatingLinkGroup(true);
      const created = await withAuth((auth) => createHomeLinkGroupAction(auth, nextName));
      const nextGroup = created.name;
      setLinkGroups((prev) => Array.from(new Set([...prev, nextGroup])));
      setLinkGroup(nextGroup);
      setLinkGroupOpen(false);
      setLinkGroupInput("");
    } catch (err) {
      console.error(err);
      setError("Failed to create link group");
    } finally {
      setCreatingLinkGroup(false);
    }
  };

  const resetForm = () => {
    setName("");
    setUrl("");
    setSecondaryUrls([]);
    setSecondaryUrlsExpanded(false);
    setIcon(null);
    setIconEdited(false);
    setFolder("");
    setStatusCheck(false);
    setStatusCheckEndpoint("");
    setStatusCheckMethod("GET");
    setStatusCheckAuthType("none");
    setBearerToken("");
    setBasicUsername("");
    setBasicPassword("");
    setCustomHeaderName("");
    setCustomHeaderValue("");
    setStatusCheckShowAsUpRaw("200,201,202,204,301,302,304");
    setLinkId(generateRandomId());
  };


  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const optimisticId = isEditing ? link?.id : linkId;
    const rollback = onOptimisticSave && optimisticId
      ? onOptimisticSave(
        {
          id: optimisticId,
          title: name,
          url,
          iconUrl: icon?.url ?? "",
          collection: linkGroup,
          folder: folder || undefined,
          statusCheck,
        },
        isEditing ? "update" : "create",
      )
      : undefined;

    try {
      await saveLink();
      if (isEditing && link?.id) {
        const currentPrefs = user?.linkViewPreferences || {};
        const currentOverrides = currentPrefs.tileOverrides || {};
        const prevOverride = currentOverrides[link.id] || {};
        if ((prevOverride.showStatusDot !== false) !== showStatusDot) {
          await updateUserProperty("linkViewPreferences", {
            ...currentPrefs,
            tileOverrides: {
              ...currentOverrides,
              [link.id]: { ...prevOverride, showStatusDot },
            },
          } as unknown as JsonValue);
        }
      }
      if (onClose) await onClose();
    } catch (err) {
      if (typeof rollback === "function") rollback();
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const handleAddAnother = async () => {
    setLoading(true);
    setError(null);

    const optimisticId = isEditing ? link?.id : linkId;
    const rollback = onOptimisticSave && optimisticId
      ? onOptimisticSave(
        {
          id: optimisticId,
          title: name,
          url,
          iconUrl: icon?.url ?? "",
          collection: linkGroup,
          folder: folder || undefined,
          statusCheck,
        },
        isEditing ? "update" : "create",
      )
      : undefined;

    try {
      await saveLink();
      resetForm();
    } catch (err) {
      if (typeof rollback === "function") rollback();
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!isEditing || !link?.id) return;
    if (!confirm("Are you sure you want to delete this link?")) return;

    setDeleting(true);
    setError(null);

    try {
      await withAuth((auth) => deleteLinkItemAction(auth, link.id!));
      if (onClose) await onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setDeleting(false);
    }
  };

  const presetScopes = ["Local", "LAN", "Tailscale", "Public"];
  const allScopeOptions = [...presetScopes, ...customScopes];

  const commitScopeEdit = (index: number) => {
    const trimmed = editingScopeDraft.trim();
    if (trimmed) {
      setSecondaryUrls((current) =>
        current.map((item, idx) => (idx === index ? { ...item, name: trimmed } : item)),
      );
      if (!allScopeOptions.some((opt) => opt.toLowerCase() === trimmed.toLowerCase())) {
        setCustomScopes((prev) => [...prev, trimmed]);
      }
    }
    setEditingScopeIdx(null);
    setEditingScopeDraft("");
  };

  const confirmCreateFolderInline = async (groupName: string) => {
    const trimmed = newFolderName.trim();
    if (!trimmed) {
      setCreatingInGroup(null);
      return;
    }
    setFoldersByGroup((prev) => {
      const existing = prev[groupName] ?? [];
      if (existing.some((f) => f.toLowerCase() === trimmed.toLowerCase())) return prev;
      return {
        ...prev,
        [groupName]: [...existing, trimmed].sort((a, b) =>
          a.localeCompare(b, undefined, { sensitivity: "base" }),
        ),
      };
    });
    setLinkGroup(groupName);
    setFolder(trimmed);
    setCreatingInGroup(null);
    setNewFolderName("");
    setLinkGroupOpen(false);
    // Persist immediately in backend
    const meta = groupFolderIds[groupName];
    if (meta) {
      try {
        await withAuth((auth) =>
          createLinksFolderAction(auth, {
            list: meta.listId,
            parentFolder: meta.folderId,
            name: trimmed,
          }),
        );
      } catch (err) {
        console.error("Failed to create folder immediately:", err);
      }
    }
  };

  const confirmCreateGroupInline = async () => {
    const trimmed = newGroupNameInline.trim();
    if (!trimmed) {
      setCreatingGroupInline(false);
      return;
    }
    try {
      await withAuth((auth) => createHomeLinkGroupAction(auth, trimmed));
      setLinkGroups((prev) =>
        prev.some((g) => g.toLowerCase() === trimmed.toLowerCase()) ? prev : [...prev, trimmed],
      );
      setLinkGroup(trimmed);
      setFolder("");
    } catch (err) {
      console.error("Failed to create group:", err);
    } finally {
      setCreatingGroupInline(false);
      setNewGroupNameInline("");
      setLinkGroupOpen(false);
    }
  };

  if (isEditing) {
    const allGroups = Array.from(
      new Set([...linkGroups, ...(linkGroup ? [linkGroup] : [])]),
    );
    const activeTargetLabel = folder || linkGroup || "Select group";

    return (
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-6 sm:grid-cols-[176px_minmax(0,1fr)] sm:items-center">
          {/* Left: borderless live preview */}
          <div className="flex flex-col items-center justify-center gap-2 py-2 sm:border-r sm:border-white/10 sm:pr-6">
            {renderPreview ? (
              renderPreview({
                name: name || "Link name",
                url,
                iconUrl: icon?.url ?? "",
                statusCheck: statusCheck && showStatusDot,
              })
            ) : (
              <div className="group flex flex-col items-center justify-between space-y-2 frosted rounded-2xl p-3 min-h-18 w-30 mx-auto">
                {icon?.url ? (
                  <AppIcon
                    source={icon.url}
                    alt={icon?.name ?? "Custom Icon"}
                    className="h-8.75 w-8.75 text-foreground group-hover:text-primary transition-colors"
                    imageClassName="object-contain"
                  />
                ) : null}
                <span className="text-sm text-white">{name || "Link name"}</span>
              </div>
            )}
          </div>

          {/* Right: URL-first form */}
          <div className="space-y-4">
            {/* Primary URL + inline rail-style group/folder picker + secondary URLs */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="link-url" className="text-xs text-white/70">
                  URL
                </Label>
                <button
                  type="button"
                  aria-label="Add secondary URL"
                  title="Add secondary URL"
                  onClick={() => {
                    setSecondaryUrlsExpanded(true);
                    setSecondaryUrls((current) => [
                      ...current,
                      { name: "Local", url: "", routingRule: "" },
                    ]);
                  }}
                  className="flex h-5 w-5 items-center justify-center rounded text-white/55 transition-colors hover:bg-white/10 hover:text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="flex h-10 items-center gap-1 rounded-lg border border-white/15 bg-black/30 pl-3 pr-1 transition-colors focus-within:border-primary">
                <input
                  id="link-url"
                  type="url"
                  value={url ?? ""}
                  onChange={(e) => setUrl(e.target.value)}
                  onBlur={handleUrlBlur}
                  placeholder="https://example.com"
                  className="min-w-0 flex-1 bg-transparent font-mono text-xs text-white outline-none placeholder:text-white/35"
                />
                <div className="flex shrink-0 items-center border-l border-white/10 pl-1.5">
                  <Popover open={linkGroupOpen} onOpenChange={setLinkGroupOpen}>
                    <PopoverTrigger asChild>
                      <button
                        type="button"
                        role="combobox"
                        aria-expanded={linkGroupOpen}
                        aria-label="Select list or folder"
                        className="inline-flex max-w-[140px] items-center gap-1.5 rounded-md px-1.5 py-1 text-xs font-medium text-white/85 transition-colors hover:bg-white/10 hover:text-white"
                      >
                        <AppIcon
                          source={folder ? "fa6-solid:folder-open" : "fa6-solid:layer-group"}
                          alt={activeTargetLabel}
                          className="h-3.5 w-3.5 shrink-0"
                          monoClassName="bg-foreground"
                          imageClassName="object-contain"
                        />
                        <span className="truncate">{activeTargetLabel}</span>
                        <ChevronsUpDown className="h-3 w-3 shrink-0 opacity-50" />
                      </button>
                    </PopoverTrigger>
                    <PopoverContent align="end" className="frosted text-foreground w-64 p-0">
                      <Command
                        value={commandValue}
                        onValueChange={(next) => {
                          if (!creatingInGroup && !creatingGroupInline) setCommandValue(next);
                        }}
                        className="text-foreground"
                      >
                        <CommandInput
                          placeholder="Search lists or folders..."
                          className="h-9"
                          onFocus={() => {
                            if (creatingInGroup) setCreatingInGroup(null);
                            if (creatingGroupInline) setCreatingGroupInline(false);
                          }}
                        />
                        <CommandList className="max-h-72">
                          <CommandEmpty>No destinations found.</CommandEmpty>
                          {allGroups.map((groupName) => {
                            const groupFolders = foldersByGroup[groupName] ?? [];
                            const isRootSelected = linkGroup === groupName && !folder;
                            return (
                              <CommandGroup key={groupName} className="text-foreground">
                                <div className="flex items-center justify-between gap-1.5 px-1 py-1">
                                  <button
                                    type="button"
                                    onMouseDown={(e) => e.stopPropagation()}
                                    onClick={() => {
                                      setLinkGroup(groupName);
                                      setFolder("");
                                      setCreatingInGroup(null);
                                      setLinkGroupOpen(false);
                                    }}
                                    title={`Save directly in ${groupName} (no folder)`}
                                    className={cn(
                                      "flex min-w-0 flex-1 items-center gap-2 rounded-md px-1.5 py-1 text-left text-xs font-medium transition-colors",
                                      isRootSelected
                                        ? "text-foreground"
                                        : "text-foreground/80 hover:bg-white/[0.05] hover:text-foreground",
                                    )}
                                  >
                                    <AppIcon
                                      source="fa6-solid:layer-group"
                                      alt={groupName}
                                      className="h-4 w-4 shrink-0 opacity-85"
                                      monoClassName="bg-foreground"
                                      imageClassName="object-contain"
                                    />
                                    <span className="truncate">{groupName}</span>
                                    {isRootSelected && (
                                      <Check className="ml-auto h-3.5 w-3.5 shrink-0 opacity-90" />
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    aria-label={`New folder in ${groupName}`}
                                    title={`New folder in ${groupName}`}
                                    onMouseDown={(e) => e.stopPropagation()}
                                    onClick={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      setCreatingGroupInline(false);
                                      setCreatingInGroup(groupName);
                                      setNewFolderName("");
                                      setCommandValue("");
                                    }}
                                    className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-white/55 transition-colors hover:bg-white/15 hover:text-white"
                                  >
                                    <Plus className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                                <div className="ml-[17px] border-l border-white/12 pl-2">
                                  {creatingInGroup === groupName && (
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
                                            void confirmCreateFolderInline(groupName);
                                          } else if (e.key === "Escape") {
                                            e.preventDefault();
                                            setCreatingInGroup(null);
                                            setNewFolderName("");
                                          }
                                        }}
                                        placeholder="Name"
                                        aria-label={`New folder name in ${groupName}`}
                                        className="min-w-0 flex-1 border-b border-muted-foreground/30 bg-transparent pb-0.5 text-sm text-foreground outline-none placeholder:text-muted-foreground/60 focus:border-muted-foreground/45"
                                      />
                                      <button
                                        type="button"
                                        aria-label="Confirm new folder"
                                        title="Create folder"
                                        onClick={(e) => {
                                          e.preventDefault();
                                          e.stopPropagation();
                                          void confirmCreateFolderInline(groupName);
                                        }}
                                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-white/80 transition-colors hover:bg-white/15 hover:text-white"
                                      >
                                        <Check className="h-3.5 w-3.5" />
                                      </button>
                                    </div>
                                  )}
                                  {groupFolders.map((folderName) => {
                                    const isSelected =
                                      linkGroup === groupName && folder === folderName;
                                    return (
                                      <CommandItem
                                        key={`${groupName}/${folderName}`}
                                        value={`${groupName} ${folderName}`}
                                        onSelect={() => {
                                          setLinkGroup(groupName);
                                          setFolder(folderName);
                                          setCreatingInGroup(null);
                                          setLinkGroupOpen(false);
                                        }}
                                        className={cn(
                                          "gap-2",
                                          (creatingInGroup !== null || creatingGroupInline) &&
                                            "data-[selected=true]:bg-transparent data-[selected=true]:text-foreground",
                                        )}
                                      >
                                        <span className="inline-flex min-w-0 items-center gap-2">
                                          <AppIcon
                                            source="fa6-solid:folder-open"
                                            alt={folderName}
                                            className="h-4 w-4 shrink-0"
                                            monoClassName="bg-foreground"
                                            imageClassName="object-contain"
                                          />
                                          <span className="truncate">{folderName}</span>
                                        </span>
                                        <Check
                                          className={cn(
                                            "ml-auto h-3.5 w-3.5",
                                            isSelected ? "opacity-100" : "opacity-0",
                                          )}
                                        />
                                      </CommandItem>
                                    );
                                  })}
                                </div>
                              </CommandGroup>
                            );
                          })}
                        </CommandList>
                        <div className="border-t border-white/10 p-1">
                          {creatingGroupInline ? (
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
                                value={newGroupNameInline}
                                onChange={(e) => setNewGroupNameInline(e.target.value)}
                                onKeyDown={(e) => {
                                  e.stopPropagation();
                                  if (e.key === "Enter") {
                                    e.preventDefault();
                                    void confirmCreateGroupInline();
                                  } else if (e.key === "Escape") {
                                    e.preventDefault();
                                    setCreatingGroupInline(false);
                                    setNewGroupNameInline("");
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
                                  void confirmCreateGroupInline();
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
                                setCreatingGroupInline(true);
                                setNewGroupNameInline("");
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

              {secondaryUrls.map((entry, index) => {
                const isEditingScope = editingScopeIdx === index;
                const labelText = entry.name || "Local";
                return (
                  <div
                    key={index}
                    className="flex h-10 items-center gap-1.5 rounded-lg border border-white/15 bg-black/30 px-1.5 transition-colors focus-within:border-primary"
                  >
                    <div className="flex shrink-0 items-center gap-0.5 border-r border-white/10 pr-1.5">
                      {!isEditingScope && (
                        <button
                          type="button"
                          aria-label="Edit secondary URL label"
                          title="Edit label"
                          onClick={() => {
                            setOpenScopeIdx(null);
                            setEditingScopeIdx(index);
                            setEditingScopeDraft(labelText);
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
                          onBlur={() => commitScopeEdit(index)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              commitScopeEdit(index);
                            } else if (e.key === "Escape") {
                              e.preventDefault();
                              setEditingScopeIdx(null);
                              setEditingScopeDraft("");
                            }
                          }}
                          aria-label="Custom secondary URL label"
                          className="h-7 w-20 rounded bg-white/5 px-1.5 text-xs font-medium text-foreground outline-none focus:ring-1 focus:ring-white/25"
                        />
                      ) : (
                        <Popover
                          open={openScopeIdx === index}
                          onOpenChange={(next) => setOpenScopeIdx(next ? index : null)}
                        >
                          <PopoverTrigger asChild>
                            <button
                              type="button"
                              aria-label="Select secondary URL label"
                              className="inline-flex h-7 items-center gap-1 rounded px-1.5 text-xs font-medium text-white/85 transition-colors hover:bg-white/10 hover:text-white"
                            >
                              <span className="max-w-[76px] truncate">{labelText}</span>
                              <ChevronDown className="h-3 w-3 shrink-0 opacity-60" />
                            </button>
                          </PopoverTrigger>
                          <PopoverContent align="start" className="frosted text-foreground w-40 p-1">
                            {allScopeOptions.map((option) => (
                              <button
                                key={option}
                                type="button"
                                onClick={() => {
                                  setSecondaryUrls((current) =>
                                    current.map((item, idx) =>
                                      idx === index ? { ...item, name: option } : item,
                                    ),
                                  );
                                  setOpenScopeIdx(null);
                                }}
                                className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-xs text-foreground transition-colors hover:bg-white/10"
                              >
                                <span className="truncate">{option}</span>
                                {labelText === option && (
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
                        setSecondaryUrls((current) =>
                          current.map((item, idx) =>
                            idx === index ? { ...item, url: e.target.value } : item,
                          ),
                        )
                      }
                      placeholder="https://example.local"
                      className="min-w-0 flex-1 bg-transparent font-mono text-xs text-white outline-none placeholder:text-white/35"
                    />
                    <button
                      type="button"
                      aria-label={`Remove secondary URL ${index + 1}`}
                      title="Remove URL"
                      onClick={() =>
                        setSecondaryUrls((current) => current.filter((_, idx) => idx !== index))
                      }
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-white/45 transition-colors hover:bg-white/10 hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Icon + Title row */}
            <div className="flex items-end gap-2.5">
              <div className="space-y-1.5">
                <Label className="text-xs text-white/70">Icon</Label>
                <Popover modal={true} open={open} onOpenChange={setOpen}>
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      title="Change icon"
                      aria-label="Change icon"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-black/30 p-2 transition-colors hover:border-white/30 hover:bg-white/10"
                    >
                      <Icon
                        set={String(icon?.iconSet) || ""}
                        url={String(icon?.url) || ""}
                        name={String(icon?.name) || ""}
                      />
                    </button>
                  </PopoverTrigger>
                  <PopoverContent className="frosted text-foreground space-y-3">
                    <IconPickerComponent
                      initialIcons={icons}
                      initialSelection={icon}
                      onSelect={(iconObj) => {
                        setIcon(iconObj);
                        setIconEdited(true);
                        setOpen(false);
                      }}
                    />
                    <div className="border-t border-white/10 pt-2">
                      <Label htmlFor="opt-d-iconUrl" className="text-xs text-white/70">
                        Custom Icon URL
                      </Label>
                      <Input
                        id="opt-d-iconUrl"
                        placeholder="https://example.com/icon.svg"
                        className="mt-1 frosted"
                        value={icon?.url ?? ""}
                        onChange={(e) => {
                          setIcon({ iconSet: "custom", url: e.target.value });
                          setIconEdited(true);
                        }}
                      />
                    </div>
                  </PopoverContent>
                </Popover>
                <input type="hidden" name="icon" value={icon?.url ?? ""} />
              </div>

              <div className="min-w-0 flex-1 space-y-1.5">
                <Label htmlFor="link-title" className="text-xs text-white/70">
                  Title
                </Label>
                <Input
                  id="link-title"
                  value={name ?? ""}
                  onChange={(e) => setName(e.target.value)}
                  onBlur={handleNameBlur}
                  placeholder="Title"
                  className="h-10 frosted"
                />
              </div>
            </div>

            {/* Monitoring & status dot switches */}
            <div className="space-y-3 border-t border-white/10 pt-3.5">
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-medium text-white/90">Enable monitoring</span>
                <Switch
                  id="status-checks"
                  checked={statusCheck}
                  onCheckedChange={(v) => setStatusCheck(Boolean(v))}
                />
              </div>
              <div className="space-y-1.5">
                <div
                  aria-disabled={!statusCheck}
                  className={cn(
                    "flex items-center justify-between gap-3 transition-opacity",
                    !statusCheck && "cursor-not-allowed opacity-45",
                  )}
                >
                  <span
                    className={cn(
                      "text-sm font-medium",
                      statusCheck ? "text-white/90" : "text-white/50",
                    )}
                  >
                    Show monitoring status dot
                  </span>
                  <Switch
                    checked={statusCheck && showStatusDot}
                    disabled={!statusCheck}
                    onCheckedChange={(checked) => setShowStatusDot(Boolean(checked))}
                  />
                </div>
                <p className="text-[11px] leading-snug text-white/50">
                  Custom monitoring properties can be set in monitoring properties after saving.
                </p>
              </div>
            </div>
          </div>
        </div>

        {error && <p className="text-xs text-red-400">{error}</p>}

        {/* Footer */}
        <div className="flex items-center justify-between pt-2">
          <Button
            type="button"
            variant="destructive"
            size="sm"
            disabled={loading || deleting}
            onClick={handleDelete}
            className="gap-1.5"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {deleting ? "Deleting..." : "Delete"}
          </Button>
          <div className="flex items-center gap-2">
            {onClose && (
              <Button variant="ghost" size="sm" type="button" onClick={() => void onClose()}>
                Cancel
              </Button>
            )}
            <Button size="sm" type="submit" disabled={loading || deleting}>
              {loading ? "Saving..." : "Save"}
            </Button>
          </div>
        </div>
      </form>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="grid grid-cols-[1fr_auto_1fr] gap-2 justify-center relative"
    >
      <section className="max-h-100 overflow-scroll">
        <Label htmlFor="link-title">Name</Label>
        <Input
          id="link-title"
          className="frosted"
          placeholder="Title"
          value={name ?? ""}
          onChange={(e) => setName(e.target.value)}
          onBlur={handleNameBlur}
        />

        <Label htmlFor="link-url">URL</Label>
        <Input
          id="link-url"
          className="frosted"
          placeholder="https://example.com"
          value={url ?? ""}
          onChange={(e) => setUrl(e.target.value)}
          onBlur={handleUrlBlur}
        />

        <div className="mt-3">
          {!secondaryUrlsExpanded ? (
            <button
              type="button"
              className="text-sm text-primary underline-offset-4 hover:underline"
              onClick={() => setSecondaryUrlsExpanded(true)}
            >
              Add more URLs
            </button>
          ) : (
            <>
              <Separator className="my-3" />
              <section>
                <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Label className="font-medium">Secondary urls</Label>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button type="button" aria-label="About secondary URL routing" className="text-muted-foreground hover:text-foreground">
                        <CircleHelp className="h-3.5 w-3.5" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent>Route this link to another URL when opened from a matching origin or hostname.</TooltipContent>
                  </Tooltip>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 rounded-full"
                  aria-label="Add secondary URL"
                  title="Add secondary URL"
                  onClick={() => setSecondaryUrls((current) => [...current, { name: "", url: "", routingRule: "" }])}
                >
                  <Plus className="h-4 w-4" />
                </Button>
                </div>

                <div className="mt-2 flex flex-col gap-3">
                  {secondaryUrls.map((entry, index) => (
                    <div key={index} className="grid gap-2 rounded-md border border-white/10 p-2">
                    <div className="flex items-center gap-2">
                      <Input placeholder="Name" aria-label="Secondary URL name" value={entry.name} onChange={(e) => setSecondaryUrls((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, name: e.target.value } : item))} className="frosted" />
                      <Button type="button" variant="ghost" size="icon" className="h-8 w-8 shrink-0" aria-label={`Remove secondary URL ${index + 1}`} onClick={() => setSecondaryUrls((current) => current.filter((_, itemIndex) => itemIndex !== index))}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                    <Input placeholder="URL" aria-label="Secondary URL" value={entry.url} onChange={(e) => setSecondaryUrls((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, url: e.target.value } : item))} className="frosted" />
                    <Input placeholder="Routing rule (e.g. localhost, 192.168.1.10, example.com)" aria-label="Secondary URL routing rule" value={entry.routingRule} onChange={(e) => setSecondaryUrls((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, routingRule: e.target.value } : item))} className="frosted" />
                    </div>
                  ))}
                </div>
              </section>
              <Separator className="my-3" />
            </>
          )}
        </div>

        <Label htmlFor="link-image">Icon</Label>
        <RadioGroup className="flex flex-wrap items-center gap-2" defaultValue="current">
          <Label
            key={name}
            className="h-8.75 w-24 frosted rounded-md flex items-center justify-center gap-2 outline-2 outline-transparent has-checked:outline-primary"
          >
            <RadioGroupItem value={name} className="hidden" />
            <Icon set={String(icon?.iconSet) || ""} url={String(icon?.url) || ""} name={String(icon?.name) || ""} />
            <span>
              {isEditing
                ? "Current"
                : "Auto"}
            </span>
          </Label>
          <Popover modal={true}>
            <PopoverTrigger>
                <Label
                className="h-8.75 frosted rounded-md flex items-center justify-center px-2 gap-2 outline-2 outline-transparent cursor-pointer"
                title="Set icon by link"
              >
                <Iconify icon="fa6-solid:paperclip" />
                <span>Link</span>
              </Label>
            </PopoverTrigger>

            <PopoverContent className="frosted p-3 text-foreground w-75">
              <div className="flex flex-col gap-2">
                <Label htmlFor="iconUrl">Icon URL</Label>
                <Input
                  id="iconUrl"
                  name="iconUrl"
                  placeholder="https://example.com/icon.svg"
                  className="frosted"
                  defaultValue={icon?.url ?? ""}
                  onChange={(e) => {
                    const url = e.target.value;
                    setIcon({ iconSet: "custom", url });
                    setIconEdited(true);

                    const hidden = document.querySelector<HTMLInputElement>('input[name="icon"]');
                    if (hidden) hidden.value = url;
                  }}
                />
              </div>
            </PopoverContent>
          </Popover>

          <Popover modal={true} open={open} onOpenChange={setOpen}>
            <PopoverTrigger>
              <Label
                key={name}
                className="h-8.75 frosted rounded-md flex items-center justify-center px-2 gap-2 outline-2 outline-transparent has-checked:outline-primary"
              >
                <Iconify icon="fa6-solid:ellipsis-vertical" />
                <span>Icon Picker</span>
              </Label>
            </PopoverTrigger>
            <PopoverContent className="frosted text-foreground">
              <IconPickerComponent
                initialIcons={icons}
                initialSelection={icon}
                onSelect={(iconObj) => {
                  setIcon(iconObj);
                  setIconEdited(true);
                  setOpen(false);
                }}
              />
            </PopoverContent>
          </Popover>
          <input type="hidden" name="icon" value={icon?.url ?? ""} />
        </RadioGroup>
        <div className="mt-3 flex items-center gap-2">
          <Switch
            id="status-checks"
            checked={statusCheck}
            onCheckedChange={(v) => setStatusCheck(Boolean(v))}
          />
          <Label htmlFor="status-checks" className="text-sm">
            Status checks
          </Label>
        </div>
        {statusCheck && (
          <p className="text-sm text-muted-foreground pt-1">
            Visit <Link to="/apps/monitoring" className="underline">
              monitoring page
            </Link> to edit this link's monitoring preferences
          </p>
        )}
      </section>

      <Separator orientation="vertical" className="frosted" />

      <section className="flex flex-col gap-1.5 justify-center pb-10">
        <div className="flex gap-2 justify-between items-center">
          <Label className="font-medium">Link Group</Label>
          <Popover open={linkGroupOpen} onOpenChange={setLinkGroupOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                role="combobox"
                aria-expanded={linkGroupOpen}
                className={cn(
                  "rounded-full bg-white border-0 frosted w-42.5 justify-between",
                  missingCreateLinkGroup && "text-red-600 outline-2 outline-red-500"
                )}
              >
                {linkGroup || "Select or create"}
                <ChevronsUpDown className="opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-57.5 p-0">
              <Command className="text-black">
                <CommandInput
                  placeholder="Search or create group..."
                  value={linkGroupInput}
                  onValueChange={setLinkGroupInput}
                  className="h-9"
                />
                <CommandList>
                  <CommandEmpty>
                    {linkGroupInput ? `Create \"${linkGroupInput}\"` : "No groups found."}
                  </CommandEmpty>
                  <CommandGroup className="text-black">
                    {filteredLinkGroups.map((group) => (
                      <CommandItem
                        key={group}
                        value={group}
                        onSelect={() => handleSelectLinkGroup(group)}
                      >
                        {group}
                        <Check
                          className={cn(
                            "ml-auto",
                            linkGroup === group ? "opacity-100" : "opacity-0"
                          )}
                        />
                      </CommandItem>
                    ))}
                    {linkGroupInput &&
                      !linkGroups.some(
                        (group) => group.toLowerCase() === linkGroupInput.toLowerCase()
                      ) && (
                        <CommandItem
                          value={linkGroupInput}
                          disabled={creatingLinkGroup}
                          onSelect={() => handleSelectLinkGroup(linkGroupInput)}
                        >
                          {creatingLinkGroup
                            ? "Creating..."
                            : `Create \"${linkGroupInput}\"`}
                        </CommandItem>
                      )}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
        </div>
        {missingCreateLinkGroup && (
          <p className="text-xs text-red-500 text-right">
            Choose or create a link group.
          </p>
        )}
        <div className="flex gap-4 justify-between items-center">
          <Label className="font-medium">Folder</Label>
          <Input
            type="text"
            placeholder="optional"
            value={folder}
            onChange={(e) => setFolder(e.target.value)}
            className="frosted w-36"
          />
        </div>

        <div className="mt-4">
          <p className="text-xs text-gray-400 mb-1">
            Preview {isEditing && "(Editing)"}
          </p>
          {renderPreview ? (
            <div className="flex justify-center pt-1">
              {renderPreview({
                name: name || "Link name",
                url,
                iconUrl: icon?.url ?? "",
                statusCheck,
              })}
            </div>
          ) : (
            <div className="group flex flex-col items-center justify-between space-y-2 frosted rounded-2xl p-2 min-h-18 w-30 mx-auto">
              {icon?.url ? (
                <AppIcon
                  source={icon.url}
                  alt={icon?.name ?? "Custom Icon"}
                  className="h-8.75 w-8.75 text-foreground group-hover:text-primary transition-colors"
                  imageClassName="object-contain"
                />
              ) : null}
              <span className="text-sm text-white">{name || "Link name"}</span>
            </div>
          )}
        </div>
      </section>

      <div className="justify-self-end col-span-full gap-2 flex">
        {error && <p className="text-red-500">{error}</p>}
        {isEditing && (
          <Button
            type="button"
            variant="destructive"
            disabled={loading || deleting}
            onClick={handleDelete}
            className="mr-auto"
          >
            {deleting ? "Deleting..." : "Delete"}
          </Button>
        )}
        {!isEditing && (
          <Button
            type="button"
            variant="secondary"
            disabled={loading}
            onClick={handleAddAnother}
          >
            Add Another
          </Button>
        )}

        <Button type="submit" disabled={loading || deleting}>
          {loading
            ? isEditing
              ? "Saving..."
              : "Adding..."
            : isEditing
              ? "Save"
              : "Add"}
        </Button>
      </div>
    </form>
  );
}

async function getIcon(
  name?: string,
  linkUrl?: string
): Promise<IconResult | null> {
  const testImage = (src: string): Promise<boolean> =>
    new Promise((resolve) => {
      if (!src) return resolve(false);
      const cleanSrc = src.replace("url:", "").replace("'", "").replace("'", "")
      const img = new Image();
      img.onload = () => resolve(true);
      img.onerror = () => resolve(false);
      img.src = cleanSrc;
    });

  const normalizeUrl = (raw?: string) => {
    if (!raw) return null;
    try {
      return new URL(raw.includes("://") ? raw : `https://${raw}`);
    } catch {
      return null;
    }
  };


  if (name) {
    const safeName = name.trim().replace(/\s+/g, "-").toLowerCase();
    if (safeName) {
      const autoIcon = `url:/icons/svg/${safeName}-light.svg`;
      if (await testImage(autoIcon)) {
        return { iconSet: "mono", url: autoIcon };
      }
    }
  }

  const parsed = normalizeUrl(linkUrl);
  if (parsed) {
    const favicon = `${parsed.origin}/favicon.ico`;
    if (await testImage(favicon)) {
      return { iconSet: "custom", url: favicon };
    }

    const googleFavicon = `https://www.google.com/s2/favicons?sz=128&domain=${parsed.hostname}`;
    if (await testImage(googleFavicon)) {
      return { iconSet: "custom", url: googleFavicon };
    }
  }

  return null;
}

export function Icon({
  url,
  name,
  set,
}: {
  url: string;
  set: string | null;
  name: string | null;
}) {
  if (!url || url == "undefined") {
    return (
      <div
        className="bg-white rounded-md opacity-30 h-5.5 w-5.5"
        aria-label="icon placeholder"
      />
    );
  }

  return (
    <AppIcon
      source={url}
      alt={name ?? ""}
      className="h-5.5 w-5.5 text-white"
      imageClassName="object-contain"
    />
  );
}

function generateRandomId(length = 8) {
  return Math.random().toString(36).substr(2, length);
}

function parseStatusCodeList(raw: string): number[] {
  return raw
    .split(",")
    .map((entry) => Number(entry.trim()))
    .filter((code) => Number.isInteger(code) && code >= 100 && code <= 599);
}

function parseStatusCheckAuth(raw: unknown): StatusCheckAuth | undefined {
  if (!raw) return undefined;

  let parsed: any = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw);
    } catch {
      return undefined;
    }
  }

  if (!parsed || typeof parsed !== "object") return undefined;

  if (parsed.type === "bearer" && typeof parsed.token === "string") {
    return { type: "bearer", token: parsed.token };
  }

  if (parsed.type === "basic" && typeof parsed.username === "string") {
    return {
      type: "basic",
      username: parsed.username,
      password: typeof parsed.password === "string" ? parsed.password : "",
    };
  }

  if (parsed.type === "header" && typeof parsed.name === "string") {
    return {
      type: "header",
      name: parsed.name,
      value: typeof parsed.value === "string" ? parsed.value : "",
    };
  }

  return undefined;
}
