import { useState } from "react";
import type { LinkType } from "@dashwise/types/links";
import LinkView from "@/components/widgets/LinkView";
import { ShowcaseFrame, ShowcaseSegmentedControl } from "../components/ShowcaseFrame";

const selfhst = (name: string) => `url:https://cdn.jsdelivr.net/gh/selfhst/icons/svg/${name}.svg`;

export const SAMPLE_LINKS: LinkType[] = [
  {
    id: "link-1",
    name: "Proxmox VE",
    title: "Proxmox VE",
    url: "https://pve.local:8006",
    iconUrl: selfhst("proxmox"),
    collection: "Infrastructure",
    statusCheck: true,
    position: 0,
  },
  {
    id: "link-2",
    name: "Grafana",
    title: "Grafana",
    url: "https://grafana.local",
    iconUrl: selfhst("grafana"),
    collection: "Infrastructure",
    statusCheck: true,
    position: 1,
  },
  {
    id: "link-3",
    name: "TrueNAS Scale",
    title: "TrueNAS Scale",
    url: "https://nas.local",
    iconUrl: selfhst("truenas-scale"),
    collection: "Infrastructure",
    position: 2,
  },
  {
    id: "link-4",
    name: "AdGuard Home",
    title: "AdGuard Home",
    url: "https://dns.local",
    iconUrl: selfhst("adguard-home"),
    collection: "Infrastructure",
    position: 3,
  },
  {
    id: "link-5",
    name: "Jellyfin",
    title: "Jellyfin",
    url: "https://jellyfin.local",
    iconUrl: selfhst("jellyfin"),
    collection: "Media",
    statusCheck: true,
    position: 4,
  },
  {
    id: "link-6",
    name: "Sonarr",
    title: "Sonarr",
    url: "https://sonarr.local",
    iconUrl: selfhst("sonarr"),
    collection: "Media",
    position: 5,
  },
  {
    id: "link-7",
    name: "Radarr",
    title: "Radarr",
    url: "https://radarr.local",
    iconUrl: selfhst("radarr"),
    collection: "Media",
    position: 6,
  },
  {
    id: "link-8",
    name: "Home Assistant",
    title: "Home Assistant",
    url: "https://ha.local:8123",
    iconUrl: selfhst("home-assistant"),
    collection: "Media",
    position: 7,
  },
];

const DATA_STATE_TABS = [
  { value: "populated", label: "showcase data" },
  { value: "empty", label: "empty" },
];

const TILE_STYLE_TABS = [
  { value: "default", label: "default" },
  { value: "compact", label: "compact" },
  { value: "icon-only", label: "icon only" },
];

export default function LinkViewShowcase() {
  const [dataState, setDataState] = useState("populated");
  const [tileStyle, setTileStyle] = useState("default");

  return (
    <ShowcaseFrame
      title="link view"
      description="Switch between populated fixture data and empty state, and preview tile density modes."
      defaultSurface="frosted-dark"
      controls={
        <>
          <ShowcaseSegmentedControl
            label="LinkView data state"
            value={dataState}
            onValueChange={setDataState}
            options={DATA_STATE_TABS}
          />
          {dataState === "populated" && (
            <ShowcaseSegmentedControl
              label="LinkView tile style"
              value={tileStyle}
              onValueChange={setTileStyle}
              options={TILE_STYLE_TABS}
            />
          )}
        </>
      }
      code={`import LinkView from "@/components/widgets/LinkView";

<LinkView links={sampleLinks} linkTileStyle="default" />`}
    >
      <LinkView
        key={`${dataState}-${tileStyle}`}
        links={dataState === "populated" ? SAMPLE_LINKS : []}
        linkTileStyle={tileStyle}
      />
    </ShowcaseFrame>
  );
}
