import { useState } from "react";
import type { LinkType } from "@dashwise/types/links";
import { LinkTile } from "@/components/widgets/LinkView";
import { ShowcaseFrame, ShowcaseSegmentedControl } from "../components/ShowcaseFrame";

type TileStyle = "default" | "compact" | "icon-only";

const TILE_STYLE_OPTIONS: { value: TileStyle; label: string }[] = [
  { value: "default", label: "default" },
  { value: "compact", label: "compact" },
  { value: "icon-only", label: "icon only" },
];

const selfhst = (name: string) => `url:https://cdn.jsdelivr.net/gh/selfhst/icons/svg/${name}.svg`;

const TILE_FIXTURES: Array<{ label: string; link: LinkType; isDragging?: boolean }> = [
  {
    label: "healthy monitor",
    link: {
      id: "tile-healthy",
      name: "Proxmox VE",
      title: "Proxmox VE",
      url: "https://pve.local:8006",
      iconUrl: selfhst("proxmox"),
      statusCheck: true,
    },
  },
  {
    label: "disabled monitor",
    link: {
      id: "tile-disabled",
      name: "Grafana",
      title: "Grafana",
      url: "https://grafana.local",
      iconUrl: selfhst("grafana"),
      statusCheck: true,
    },
  },
  {
    label: "unknown / offline",
    link: {
      id: "tile-offline",
      name: "TrueNAS",
      title: "TrueNAS",
      url: "https://nas.local",
      iconUrl: selfhst("truenas-scale"),
      statusCheck: true,
    },
  },
  {
    label: "no icon fallback",
    link: {
      id: "tile-no-icon",
      name: "Local Docs",
      title: "Local Docs",
      url: "https://docs.local",
    },
  },
  {
    label: "long title truncation",
    link: {
      id: "tile-long",
      name: "Home Assistant Automation Hub",
      title: "Home Assistant Automation Hub",
      url: "https://ha.local:8123",
      iconUrl: selfhst("home-assistant"),
    },
  },
  {
    label: "dragging state",
    isDragging: true,
    link: {
      id: "tile-dragging",
      name: "Jellyfin",
      title: "Jellyfin",
      url: "https://jellyfin.local",
      iconUrl: selfhst("jellyfin"),
    },
  },
];

const MONITORING_DETAILS: Record<string, { id: string; status: string }> = {
  "tile-healthy": { id: "mon-1", status: "healthy" },
  "tile-disabled": { id: "mon-2", status: "disabled" },
  "tile-offline": { id: "mon-3", status: "down" },
};

export default function LinkTileShowcase() {
  const [tileStyle, setTileStyle] = useState<TileStyle>("default");
  const [lastEvent, setLastEvent] = useState<string>("none");

  return (
    <ShowcaseFrame
      title="link tile states"
      description="Real LinkTile component across icon, monitoring dot, truncation, fallback, and dragging states."
      defaultSurface="frosted-dark"
      controls={
        <ShowcaseSegmentedControl
          label="LinkTile style"
          value={tileStyle}
          onValueChange={setTileStyle}
          options={TILE_STYLE_OPTIONS}
        />
      }
      code={`import { LinkTile } from "@/components/widgets/LinkView";

<LinkTile
  link={link}
  style="${tileStyle}"
  monitoringDetails={monitoringDetails}
  setEditingLink={(l) => {}}
  navigate={(to) => {}}
/>`}
    >
      <div className="space-y-4">
        <div
          className={
            tileStyle === "default"
              ? "grid grid-cols-2 justify-items-center gap-4 sm:grid-cols-3"
              : "flex flex-wrap items-start justify-center gap-6"
          }
        >
          {TILE_FIXTURES.map((fixture, index) => (
            <div
              key={fixture.link.id}
              className={
                tileStyle === "default"
                  ? "flex w-full max-w-[160px] flex-col items-center gap-1.5"
                  : "flex flex-col items-center gap-1.5"
              }
            >
              <LinkTile
                link={fixture.link}
                style={tileStyle}
                itemIdx={index}
                isDragging={fixture.isDragging}
                monitoringDetails={MONITORING_DETAILS}
                setEditingLink={(link) => setLastEvent(`edit:${link.title}`)}
                navigate={(to) => setLastEvent(`navigate:${to}`)}
              />
              <span className="text-[11px] opacity-60">{fixture.label}</span>
            </div>
          ))}
        </div>

        <p className="text-center font-mono text-xs opacity-65">last event: {lastEvent}</p>
      </div>
    </ShowcaseFrame>
  );
}
