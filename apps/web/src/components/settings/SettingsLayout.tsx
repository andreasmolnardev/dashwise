"use client";
import { Link, useLocation } from "react-router-dom";
import { usePageConfig } from "@/hooks/usePageConfig";
import { useEffect, useRef } from "react";
import { Label } from "@/components/ui/label";
import { faBell, faBrush, faChartLine, faCircleUser, faCircleXmark, faDisplay, faGridHorizontal, faMagnifyingGlass, faPaperclip, faPuzzlePiece, faSliders } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

const navItems = [
  { href: "/settings/account", label: "Account", icon: faCircleUser },
  { href: "/settings/appearance", label: "Appearance", icon: faBrush },
  { href: "/settings/activities", label: "Activities", icon: faBell },
  { href: "/settings/screensaver", label: "Frame", icon: faDisplay },
  { href: "/settings/search", label: "Search", icon: faMagnifyingGlass },
  { href: "/settings/integrations", label: "Integrations", icon: faPuzzlePiece },
  { href: "/settings/apps", label: "Apps", icon: faGridHorizontal },
  { href: "/settings/general", label: "General", icon: faSliders },
];

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  const pathname = useLocation().pathname;
  const selectedRef = useRef<HTMLAnchorElement | null>(null);

  useEffect(() => {
    selectedRef.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [pathname]);

  return (
    <div className="flex h-dvh bg-(--surface) text-white p-4">
      <div className="w-[25%]">
        <h1 className="scroll-m-20 text-4xl font-bold tracking-tight text-balance">Settings</h1>

        <div className="relative flex flex-col h-[calc(100%-35px)] justify-between py-4">
          <div className="space-y-1">
            {navItems.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  ref={active ? selectedRef : undefined}
                  to={item.href}
                  aria-current={active ? "page" : undefined}
                  className="block group w-[95%] rounded-md transition-colors aria-[current=page]:frosted-lite-control-active aria-[current=page]:font-bold"
                >
                  <div className="flex items-center space-x-2 p-2 settings-label-div rounded-md relative">
                    <FontAwesomeIcon icon={item.icon} className="text-lg group-hover:text-(--primary)" />
                    <Label className="cursor-pointer">{item.label}</Label>
                  </div>
                </Link>
              );
            })}
          </div>

          <Link key="/home" to="/home" className="block group w-[95%] rounded-md">
            <div className="flex items-center space-x-2 p-2 settings-label-div rounded-md relative">
              <FontAwesomeIcon icon={faCircleXmark} className="group-hover:text-(--primary)"/>
              <Label className="cursor-pointer">Close</Label>
            </div>
          </Link>
        </div>

      </div>

      <div className="flex-1 overflow-y-auto">{children}</div>
    </div>
  );
}
