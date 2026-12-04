import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { MaterialSymbolsIcon, QuickLaunchPopover as SharedQuickLaunchPopover } from "@dashwise/ui";
import config from "@/lib/config";

const sections = [
  { title: "Apps menu", items: [["Dashboard", "/home", "home"], ["Notifications", "/apps/monitoring/notifications", "notifications"], ["News", "/apps/news", "newspaper"], ["Links", "/apps/links", "link"], ["Monitoring", "/apps/monitoring", "monitor_heart"], ["Views", "/apps/views", "table_chart"], ["Smart Frame", "/frame", "desktop_windows"]] },
  { title: "More", items: [["Settings", "/settings/appearance", "settings"], ["GitHub", "https://github.com/andreasmolnardev/dashwise-next", "github-light"]] },
];
export default function QuickLaunchPopover() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const isDashboardPage = !pathname.startsWith("/apps/") && !pathname.startsWith("/settings") && !pathname.startsWith("/frame") && !pathname.startsWith("/auth");
  return <SharedQuickLaunchPopover name={config.instance_name || "dashwise"} logo={<img src="/dashwise-icon.png" alt="" className="h-9" />} open={open} onOpenChange={setOpen} sections={sections.map(section => ({ title: section.title, items: section.items.map(([label, href, icon]) => ({ label, current: href === "/home" ? isDashboardPage : pathname.startsWith(href), icon: icon === "github-light" ? <img src="/icons/svg/github-light.svg" alt="" className="h-5 w-5" /> : <MaterialSymbolsIcon name={icon} size={20} />, onSelect: () => { if (href.startsWith("https://")) window.open(href, "_blank", "noopener,noreferrer"); else navigate(href); } })) }))} />;
}
