"use client";
import { Link, useLocation } from "react-router-dom";
import { useEffect, useRef } from "react";
import { faBell, faBrush, faChartLine, faCircleUser, faCircleXmark, faDisplay, faGridHorizontal, faMagnifyingGlass, faPuzzlePiece, faSliders } from "@fortawesome/free-solid-svg-icons";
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
  const selected = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    selected.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [pathname]);

  return (
    <div className="settings-shell flex h-dvh flex-col gap-3 p-3 text-white md:flex-row md:gap-5 md:p-6">
      <aside className="flex shrink-0 flex-col gap-3 md:w-56 md:py-3">
        <div className="flex items-center justify-between px-2">
          <h1 className="text-2xl font-semibold">Settings</h1>
          <Link to="/home" className="rounded-lg p-2 text-sm hover:bg-white/10 md:hidden">Done</Link>
        </div>
        <nav aria-label="Settings" className="scrollbar-hide flex gap-1 overflow-auto md:flex-col">
          {navItems.map(({ href, label, icon }) => {
            const active = pathname === href || pathname.startsWith(href + "/");
            return (
              <Link key={href} to={href} ref={active ? selected : undefined}
                aria-current={active ? "page" : undefined}
                className="flex shrink-0 items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-white/80 transition-colors hover:bg-white/10 aria-[current=page]:bg-white/15 aria-[current=page]:text-white">
                <FontAwesomeIcon icon={icon} className="w-5" />
                {label}
              </Link>
            );
          })}
        </nav>
        <Link to="/home" className="mt-auto hidden items-center gap-3 rounded-xl p-3 text-sm hover:bg-white/10 md:flex">
          <FontAwesomeIcon icon={faCircleXmark} /> Back to dashboard
        </Link>
      </aside>
      <main key={pathname} className="settings-content min-h-0 min-w-0 flex-1 overflow-y-auto rounded-2xl border border-white/15 bg-white/5 p-4 md:p-7">
        {children}
      </main>
    </div>
  );
}
