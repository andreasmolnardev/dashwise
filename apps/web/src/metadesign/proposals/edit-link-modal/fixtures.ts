import type { LinkType } from "@dashwise/types/links";

export const EDIT_LINK_FIXTURE: LinkType = {
  id: "link-edit-demo",
  name: "Proxmox VE",
  title: "Proxmox VE",
  url: "https://pve.local:8006",
  iconUrl: "url:https://cdn.jsdelivr.net/gh/selfhst/icons/svg/proxmox.svg",
  collection: "Infrastructure",
  folder: "Core",
  statusCheck: true,
};

export const EDIT_LINK_GROUPS = ["Infrastructure", "Media", "Monitoring", "Tools"] as const;

export const EDIT_LINK_SECONDARY_URLS = [
  { id: "sec-1", name: "LAN", url: "https://192.168.1.10:8006", rule: "local-network" },
  { id: "sec-2", name: "Tailscale", url: "https://pve.ts.net:8006", rule: "vpn" },
];

export const EDIT_LINK_ICON_CHOICES = [
  { name: "Proxmox", url: "url:https://cdn.jsdelivr.net/gh/selfhst/icons/svg/proxmox.svg" },
  { name: "Grafana", url: "url:https://cdn.jsdelivr.net/gh/selfhst/icons/svg/grafana.svg" },
  { name: "Docker", url: "url:https://cdn.jsdelivr.net/gh/selfhst/icons/svg/docker.svg" },
  { name: "Jellyfin", url: "url:https://cdn.jsdelivr.net/gh/selfhst/icons/svg/jellyfin.svg" },
  { name: "TrueNAS", url: "url:https://cdn.jsdelivr.net/gh/selfhst/icons/svg/truenas-scale.svg" },
  { name: "Traefik", url: "url:https://cdn.jsdelivr.net/gh/selfhst/icons/svg/traefik.svg" },
];
