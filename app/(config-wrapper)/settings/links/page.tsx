"use client";

import React, { useEffect, useState } from "react";
import { useConfig } from "@/context/ConfigContext";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@radix-ui/react-label";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";

import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogDescription,
} from "@/components/ui/dialog";


import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faBars, faBroom, faCaretRight, faPlusCircle, faTrash } from "@fortawesome/free-solid-svg-icons";
import LinkDetailsForm from "@/components/settings/LinkDetailsForm";
import CreateLinkGroupDialog from "@/components/settings/CreateLinkGroupDialog";
import DeleteUnusedLinkGroupsFormComponent from "@/components/settings/DeleteUnusedLinkGroupsForm";
import MoveLinkGroupsFormComponent from "@/components/settings/MoveLinkGroupsForm";

type LinkItem = {
  id: string;
  name: string;
  url: string;
  icon?: string;
  linkGroup?: string;
};

function generateRandomId(length = 8) {
  return Math.random().toString(36).substr(2, length);
}

export default function LinksSettingsPage() {
  const { config, refreshConfig } = useConfig();
  const [isCreateGroupOpen, setIsCreateGroupOpen] = useState(false);

  const [selectedGroup, setSelectedGroup] = useState<string>("");

  const baseLinkGroups = config?.linkGroups || [];
  const linkGroups = [...baseLinkGroups, "+ Add new"];

  const [selectMode, setSelectMode] = useState(false);
  const [moveMode, setMoveMode] = useState(false);
  const [selected, setSelected] = useState<Record<string, boolean>>({});

  const [localLinks, setLocalLinks] = useState<LinkItem[]>([]);
  const [editOpen, setEditOpen] = useState(false);
  const [editingLink, setEditingLink] = useState<LinkItem | null>(null);

  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);

  const checkboxClass = "h-5 w-5 rounded-full";

  // -------------------- ensure all links have an id --------------------
  useEffect(() => {
    if (!config?.links) return;

    let changed = false;
    const updatedLinks: LinkItem[] = (config.links as LinkItem[]).map((l) => {
      if (!l.id) {
        changed = true;
        return { ...l, id: generateRandomId() };
      }
      return l as LinkItem;
    });

    if (!changed) return;

    const token = localStorage.getItem("pb_token");
    if (!token) return;

    fetch("/api/v1/config?path=links", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ updatedItem: updatedLinks }),
    }).then(refreshConfig);
  }, [config?.links]);

  // -------------------- selected group --------------------
  useEffect(() => {
    if (!selectedGroup && Array.isArray(config?.linkGroups) && config!.linkGroups.length > 0) {
      setSelectedGroup(config!.linkGroups[0]);
    }
  }, [config?.linkGroups]);

  useEffect(() => {
    if (selectedGroup !== "" && config?.links) {
      setLocalLinks(
        (config.links as LinkItem[]).filter(
          (l) => (l.linkGroup ?? "") === selectedGroup
        )
      );
    } else {
      setLocalLinks([]);
    }
  }, [selectedGroup, config?.links]);

  // -------------------- move links --------------------
  const moveLinks = async (prevLocalIndex: number, newLocalIndex: number) => {
    try {
      const token = localStorage.getItem("pb_token");
      if (!token) throw new Error("Not authenticated");
      if (!config?.links) throw new Error("No links in config");

      const links = config.links as LinkItem[];
      const movedLocal = localLinks[prevLocalIndex];
      if (!movedLocal) throw new Error("Invalid source index (localLinks)");

      const srcGlobal = links.findIndex((l) => l.id === movedLocal.id);
      if (srcGlobal === -1) throw new Error("Source item not found in config.links");

      const group = selectedGroup ?? "";
      const groupIndices = links
        .map((l, i) => ((l.linkGroup ?? "") === group ? i : -1))
        .filter((i) => i !== -1);

      let dstLocal = newLocalIndex;
      if (dstLocal < 0) dstLocal = 0;
      if (dstLocal > groupIndices.length) dstLocal = groupIndices.length;

      let finalIndexOriginal: number;
      if (groupIndices.length === 0) {
        finalIndexOriginal = links.length;
      } else if (dstLocal < groupIndices.length) {
        finalIndexOriginal = groupIndices[dstLocal];
      } else {
        finalIndexOriginal = groupIndices[groupIndices.length - 1] + 1;
      }

      const dstParam = finalIndexOriginal > srcGlobal ? finalIndexOriginal - 1 : finalIndexOriginal;

      const res = await fetch("/api/v1/config/move-arrayitems?path=links", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ src: srcGlobal, dst: dstParam }),
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        await refreshConfig();
        throw new Error(json.error || "Failed to move link on server");
      }

      await refreshConfig();
    } catch (err) {
      console.error("moveLinks error:", err);
      await refreshConfig();
      throw err;
    }
  };

  // -------------------- delete links --------------------
  const deleteLinks = async (ids: string[]) => {
    const token = localStorage.getItem("pb_token");
    if (!token) throw new Error("Not authenticated");

    const updatedItem = (config.links as LinkItem[]).filter((l) => !ids.includes(l.id));

    const res = await fetch("/api/v1/config?path=links", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ updatedItem }),
    });

    const json = await res.json();
    if (!res.ok) throw new Error(json.error || "Failed to delete link(s)");

    await refreshConfig();
    setLocalLinks((prev) => prev.filter((l) => !ids.includes(l.id)));
  };

  // -------------------- select mode --------------------
  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = { ...prev };
      if (next[id]) delete next[id];
      else next[id] = true;
      return next;
    });
  };

  const selectedIds = Object.keys(selected);

  const handleDeleteSelected = () => {
    if (selectedIds.length === 0) return;
    deleteLinks(selectedIds);
    setSelected({});
    setSelectMode(false);
  };

  useEffect(() => {
    if (!selectMode) setSelected({});
  }, [selectMode]);

  useEffect(() => {
    if (selectMode && moveMode) setMoveMode(false);
  }, [selectMode]);

  useEffect(() => {
    if (moveMode && selectMode) setSelectMode(false);
  }, [moveMode]);

  // -------------------- drag/drop handlers --------------------
  const handleDragStart = (e: React.DragEvent<HTMLLIElement>, link: LinkItem) => {
    if (!moveMode) {
      e.preventDefault();
      return;
    }
    setDraggingId(link.id);
    e.dataTransfer.setData("text/plain", link.id);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOverItem = (e: React.DragEvent<HTMLLIElement>, index: number) => {
    if (!moveMode) return;
    e.preventDefault();

    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const offsetY = e.clientY - rect.top;
    const insertBefore = offsetY < rect.height / 2;
    setDropIndex(insertBefore ? index : index + 1);
    e.dataTransfer.dropEffect = "move";
  };

  const handleDragOverList = (e: React.DragEvent<HTMLUListElement>) => {
    if (!moveMode) return;
    e.preventDefault();

    if (localLinks.length === 0) {
      setDropIndex(0);
      return;
    }

    const lastItem = e.currentTarget.querySelectorAll("li")[localLinks.length - 1] as HTMLElement | undefined;

    if (lastItem) {
      const lastRect = lastItem.getBoundingClientRect();
      if (e.clientY > lastRect.bottom) setDropIndex(localLinks.length);
    }
  };

  const handleDropOnList = (e: React.DragEvent<HTMLUListElement>) => {
    if (!moveMode) return;
    e.preventDefault();

    const fromId = e.dataTransfer.getData("text/plain") || draggingId;
    if (!fromId) return;

    const targetIndex = dropIndex ?? localLinks.length;
    const fromIndex = localLinks.findIndex((l) => l.id === fromId);
    if (fromIndex === -1) return;

    let toIndex = targetIndex;
    if (fromIndex < toIndex) toIndex -= 1;
    if (toIndex < 0) toIndex = 0;
    if (toIndex > localLinks.length) toIndex = localLinks.length;

    const updated = [...localLinks];
    const [moved] = updated.splice(fromIndex, 1);
    updated.splice(toIndex, 0, moved);
    setLocalLinks(updated);

    moveLinks(fromIndex, toIndex);

    setDraggingId(null);
    setDropIndex(null);
  };

  const handleDropOnItem = (e: React.DragEvent<HTMLLIElement>, index: number) => {
    handleDropOnList(e as unknown as React.DragEvent<HTMLUListElement>);
  };

  const handleDragEnd = () => {
    setDraggingId(null);
    setDropIndex(null);
  };

  // -------------------- render --------------------
  return (
    <>
      <h1 className="text-2xl font-semibold mb-4">Links</h1>

      <div className="content space-y-2">
        {/* link group select */}
        <div className="row flex justify-between items-center">
          <Label htmlFor="link-group-select">Link Group</Label>

          <Select
            onValueChange={(val) => {
              if (val === "+ Add new") {
                setIsCreateGroupOpen(true);
                return;
              }
              setSelectedGroup(val);
            }}
            value={selectedGroup ?? ""}
          >
            <SelectTrigger className="w-64">
              <SelectValue placeholder="Select group" />
            </SelectTrigger>
            <SelectContent>
              {linkGroups.map((group: any) => (
                <SelectItem key={group} value={group}>
                  {group}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <CreateLinkGroupDialog
            open={isCreateGroupOpen}
            onOpenChange={setIsCreateGroupOpen}
            onCreated={(newGroup) => {
              setSelectedGroup(newGroup);
              setLocalLinks([]);
            }}
          />
        </div>

        {/* links list & toolbar */}
        {selectedGroup ? (
          <>
            <div className="flex items-center justify-between min-h-9 px-2">
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <Checkbox
                    checked={selectMode}
                    onCheckedChange={(val) => setSelectMode(Boolean(val))}
                    className={checkboxClass}
                  />
                  <span className="select-none">Select items {selectMode && `(${selectedIds.length})`}</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <Checkbox
                    checked={moveMode}
                    onCheckedChange={(val) => setMoveMode(Boolean(val))}
                    className={checkboxClass}
                  />
                  <span className="select-none">Move items</span>
                </label>
              </div>

              <div>
                {selectMode ? (
                  <Button
                    onClick={handleDeleteSelected}
                    disabled={selectedIds.length === 0}
                    variant="ghost"
                    className="rounded-full h-6"
                  >
                    <FontAwesomeIcon icon={faTrash} />
                    Delete selected
                  </Button>
                ) : (
                  <Dialog>
                    <DialogTrigger asChild>
                      <Button variant="ghost" className="rounded-full h-6">
                        <FontAwesomeIcon icon={faPlusCircle} />
                        Add new link
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="frosted text-white">
                      <DialogHeader>
                        <DialogTitle>Add new link</DialogTitle>
                      </DialogHeader>
                      <LinkDetailsForm link={{ linkGroup: selectedGroup }} />
                    </DialogContent>
                  </Dialog>
                )}
              </div>
            </div>

            {localLinks.length > 0 ? (
              <ul
                className="space-y-2 relative"
                onDragOver={handleDragOverList}
                onDrop={handleDropOnList}
              >
                {localLinks.map((link, idx) => {
                  const isSelected = !!selected[link.id];
                  const isDragging = draggingId === link.id;

                  return (
                    <div key={link.id} className="relative">
                      {dropIndex === idx && (
                        <div className="h-[2px] bg-primary w-full my-1 rounded" />
                      )}
                      <li
                        className={`group relative flex items-center gap-3 h-10 px-2 rounded-md transition-colors hover-frosted cursor-pointer ${isDragging ? "opacity-60" : ""}`}
                        draggable={moveMode}
                        onDragStart={(e) => handleDragStart(e, link)}
                        onDragOver={(e) => handleDragOverItem(e, idx)}
                        onDrop={(e) => handleDropOnItem(e, idx)}
                        onDragEnd={handleDragEnd}
                      >
                        <div className="w-6 h-6 flex items-center justify-center">
                          <Checkbox
                            id={`chk-${link.id}`}
                            checked={isSelected}
                            onCheckedChange={() => toggleSelect(link.id)}
                            className={`${checkboxClass} transition-opacity duration-300 ${selectMode ? "opacity-100" : "opacity-0 pointer-events-none absolute"}`}
                          />

                          {!selectMode && (
                            link.icon ? (
                              <img
                                src={link.icon}
                                alt={`${link.name} icon`}
                                className="w-8 h-8 rounded-full object-contain transition-opacity duration-300"
                                onError={(e) => {(e.target as HTMLImageElement).style.display="none";}}
                              />
                            ) : (
                              <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center text-xs transition-opacity duration-300">
                                {link.name?.slice(0,1).toUpperCase()}
                              </div>
                            )
                          )}
                        </div>

                        <a
                          href={link.url}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-3 flex-1 no-underline"
                          onClick={(e) => {
                            if (selectMode || moveMode) {
                              e.preventDefault();
                              if (selectMode) toggleSelect(link.id);
                            }
                          }}
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-medium hover:text-primary">{link.name}</span>
                            <span className="text-xs p-1 rounded-xl bg-(--primary) text-white truncate max-w-[560px]">{link.url}</span>
                          </div>
                        </a>

                        {!selectMode && !moveMode && (
                          <div className="relative">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <button aria-label="Open menu" className="p-2 rounded hover:bg-muted" onClick={e => e.stopPropagation()}>⋮</button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" side="bottom" className="w-36">
                                <DropdownMenuItem onSelect={() => { setEditingLink(link); setEditOpen(true); }}>Edit</DropdownMenuItem>
                                <DropdownMenuItem onSelect={() => deleteLinks([link.id])}>Delete</DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem>Open</DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        )}
                      </li>
                    </div>
                  );
                })}
                {dropIndex === localLinks.length && (
                  <div className="h-[2px] bg-primary w-full my-1 rounded" />
                )}
              </ul>
            ) : (
              <p className="text-sm text-gray-200 mt-4">No links in this group.</p>
            )}
          </>
        ) : (
          <p className="text-sm text-gray-200">Select a link group first</p>
        )}

        {/* manage link groups */}
        <h2 className="text-xl pt-2">Manage link groups</h2>

        <Dialog>
          <DialogTrigger asChild>
            <div className="flex border border-transparent hover-frosted items-center col-span-full p-1.5 rounded-md gap-2 cursor-pointer">
              <FontAwesomeIcon icon={faBars} />
              <p className="w-full">Rearrange</p>
              <FontAwesomeIcon icon={faCaretRight} />
            </div>
          </DialogTrigger>
          <DialogContent className="frosted">
            <DialogHeader><DialogTitle>Rearrange link groups</DialogTitle></DialogHeader>
            <MoveLinkGroupsFormComponent linkGroups={config?.linkGroups ?? []} />
          </DialogContent>
        </Dialog>

        <Dialog>
          <DialogTrigger asChild>
            <div className="flex border border-transparent hover-frosted items-center col-span-full p-1.5 rounded-md gap-2">
              <FontAwesomeIcon icon={faBroom} />
              <p className="w-full">Delete unused ones</p>
              <FontAwesomeIcon icon={faCaretRight} />
            </div>
          </DialogTrigger>
          <DialogContent className="frosted text-(--text-primary)">
            <DialogHeader>
              <DialogTitle>Delete unused link groups</DialogTitle>
            </DialogHeader>
            <DeleteUnusedLinkGroupsFormComponent
              onDeleted={async () => { await refreshConfig(); }}
            />
          </DialogContent>
        </Dialog>

        <Dialog open={editOpen} onOpenChange={(v) => { setEditOpen(v); if (!v) setEditingLink(null); }}>
          <DialogContent className="frosted text-white">
            <DialogHeader><DialogTitle>Edit link</DialogTitle></DialogHeader>
            <LinkDetailsForm
              link={editingLink ?? undefined}
              onClose={async () => {
                setEditOpen(false);
                setEditingLink(null);
                await refreshConfig();
                if (selectedGroup && (config?.links as LinkItem[])) {
                  setLocalLinks((config.links as LinkItem[]).filter(l => (l.linkGroup ?? "") === selectedGroup));
                }
              }}
            />
          </DialogContent>
        </Dialog>
      </div>
    </>
  );
}
