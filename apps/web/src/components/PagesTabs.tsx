"use client";

import { useState } from "react";
import { PageSwitcherPopover } from "@dashwise/ui";
import { usePageConfig } from "@/hooks/usePageConfig";
import { useLocation, useNavigate } from "react-router-dom";

export default function PagesTabs() {
  const { config, refreshConfig: refresh } = usePageConfig({ pageName: "home" });
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const pathname = useLocation().pathname;

  const selectedPage = pathname?.split("/").filter(Boolean)[0] || "home";
  const defaultPage = (config as { defaultPage?: string } | null)?.defaultPage;

  if (!config?.pages?.length) return null;

  const handleCreate = async () => {
    const name = window.prompt("New page name")?.trim().toLowerCase();
    if (!name) return;
    await fetch("/api/v1/pageConfig", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pageName: name, config: { template: "main", isDefault: false } }),
    });
    await refresh();
    navigate(`/${name}`);
  };

  const handleRename = async (pageName: string) => {
    const nextName = window.prompt(`Rename "${pageName}" to:`, pageName)?.trim().toLowerCase();
    if (!nextName || nextName === pageName) return;
    await fetch("/api/v1/pageConfig", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pageName, renameTo: nextName }),
    });
    await refresh();
    if (selectedPage === pageName) navigate(`/${nextName}`);
  };

  const handleSetDefault = async (pageName: string) => {
    await fetch("/api/v1/pageConfig", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pageName, config: { isDefault: true } }),
    });
    await refresh();
  };

  const handleDelete = async (pageName: string) => {
    if (!window.confirm(`Delete page "${pageName}"?`)) return;
    await fetch(`/api/v1/pageConfig?pageName=${encodeURIComponent(pageName)}`, { method: "DELETE" });
    await refresh();
    if (selectedPage === pageName) navigate("/home");
  };

  return (
    <PageSwitcherPopover
      open={open}
      onOpenChange={setOpen}
      page={selectedPage}
      pages={config.pages}
      defaultPage={defaultPage}
      onSelect={(page) => navigate(`/${page}`)}
      onCreate={handleCreate}
      onRename={handleRename}
      onSetDefault={handleSetDefault}
      onDelete={handleDelete}
      onOpenFrame={() => navigate("/frame")}
    />
  );
}
