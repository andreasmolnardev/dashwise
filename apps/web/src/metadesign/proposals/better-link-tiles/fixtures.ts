import type { LinkType } from "@dashwise/types/links";

const selfhst = (name: string) => `url:https://cdn.jsdelivr.net/gh/selfhst/icons/svg/${name}.svg`;

export const BETTER_LINK_TILES_FIXTURES: Array<{
  label: string;
  link: LinkType;
  isDragging?: boolean;
}> = [
  {
    label: "word break + healthy dot",
    link: {
      id: "tile-healthy",
      name: "Proxmox VE",
      title: "Proxmox VE",
      url: "https://pve.local:8006",
      iconUrl: selfhst("proxmox"),
      collection: "Infrastructure",
      statusCheck: true,
    },
  },
  {
    label: "avoid 1-letter orphan",
    link: {
      id: "tile-disabled",
      name: "Grafana",
      title: "Grafana",
      url: "https://grafana.local",
      iconUrl: selfhst("grafana"),
      collection: "Infrastructure",
      statusCheck: true,
    },
  },
  {
    label: "camelCase / orphan fix",
    link: {
      id: "tile-offline",
      name: "TrueNAS",
      title: "TrueNAS",
      url: "https://nas.local",
      iconUrl: selfhst("truenas-scale"),
      collection: "Infrastructure",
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
      collection: "Infrastructure",
    },
  },
  {
    label: "long title truncation",
    link: {
      id: "tile-long",
      name: "Home Assistant",
      title: "Home Assistant",
      url: "https://ha.local:8123",
      iconUrl: selfhst("home-assistant"),
      collection: "Media",
    },
  },
  {
    label: "very long title",
    link: {
      id: "tile-very-long",
      name: "Home Assistant Automation Hub",
      title: "Home Assistant Automation Hub",
      url: "https://ha.local:8123/automations",
      iconUrl: selfhst("home-assistant"),
      collection: "Media",
    },
  },
  {
    label: "demo service",
    link: { id: "tile-docker", name: "Docker", title: "Docker", url: "https://docker.local", iconUrl: selfhst("docker"), collection: "Infrastructure", statusCheck: true },
  },
  {
    label: "demo service",
    link: { id: "tile-portainer", name: "Portainer", title: "Portainer", url: "https://portainer.local", iconUrl: selfhst("portainer"), collection: "Infrastructure" },
  },
  {
    label: "demo service",
    link: { id: "tile-traefik", name: "Traefik", title: "Traefik", url: "https://traefik.local", iconUrl: selfhst("traefik"), collection: "Infrastructure", statusCheck: true },
  },
  {
    label: "demo service",
    link: { id: "tile-caddy", name: "Caddy", title: "Caddy", url: "https://caddy.local", iconUrl: selfhst("caddy"), collection: "Infrastructure" },
  },
  {
    label: "demo service",
    link: { id: "tile-nginx", name: "Nginx", title: "Nginx", url: "https://nginx.local", iconUrl: selfhst("nginx"), collection: "Infrastructure" },
  },
  {
    label: "demo service",
    link: { id: "tile-pihole", name: "Pi-hole", title: "Pi-hole", url: "https://pihole.local", iconUrl: selfhst("pi-hole"), collection: "Infrastructure", statusCheck: true },
  },
  {
    label: "demo service",
    link: { id: "tile-uptime", name: "Uptime Kuma", title: "Uptime Kuma", url: "https://uptime.local", iconUrl: selfhst("uptime-kuma"), collection: "Infrastructure" },
  },
  {
    label: "demo service",
    link: { id: "tile-vaultwarden", name: "Vaultwarden", title: "Vaultwarden", url: "https://vault.local", iconUrl: selfhst("vaultwarden"), collection: "Infrastructure" },
  },
  {
    label: "demo service",
    link: { id: "tile-tailscale", name: "Tailscale", title: "Tailscale", url: "https://tailscale.local", iconUrl: selfhst("tailscale"), collection: "Infrastructure" },
  },
  {
    label: "demo service",
    link: { id: "tile-wireguard", name: "WireGuard", title: "WireGuard", url: "https://wg.local", iconUrl: selfhst("wireguard"), collection: "Infrastructure" },
  },
  {
    label: "demo service",
    link: { id: "tile-immich", name: "Immich", title: "Immich", url: "https://immich.local", iconUrl: selfhst("immich"), collection: "Media", statusCheck: true },
  },
  {
    label: "demo service",
    link: { id: "tile-nextcloud", name: "Nextcloud", title: "Nextcloud", url: "https://cloud.local", iconUrl: selfhst("nextcloud"), collection: "Media" },
  },
  {
    label: "demo service",
    link: { id: "tile-plex", name: "Plex", title: "Plex", url: "https://plex.local", iconUrl: selfhst("plex"), collection: "Media" },
  },
  {
    label: "demo service",
    link: { id: "tile-syncthing", name: "Syncthing", title: "Syncthing", url: "https://sync.local", iconUrl: selfhst("syncthing"), collection: "Media" },
  },
];

export const BETTER_LINK_TILES_MONITORING: Record<string, { id: string; status: string }> = {
  "tile-healthy": { id: "mon-1", status: "healthy" },
  "tile-disabled": { id: "mon-2", status: "disabled" },
  "tile-offline": { id: "mon-3", status: "down" },
  "tile-docker": { id: "mon-4", status: "healthy" },
  "tile-traefik": { id: "mon-5", status: "healthy" },
  "tile-pihole": { id: "mon-6", status: "healthy" },
  "tile-immich": { id: "mon-7", status: "healthy" },
};

export interface LinkFolderFixture {
  label: string;
  key: string;
  name: string;
  collection: string;
  links: LinkType[];
}

export const BETTER_LINK_GROUPS = ["All", "Infrastructure", "Media"] as const;

export const BETTER_LINK_GROUP_META: Record<
  (typeof BETTER_LINK_GROUPS)[number],
  { label: string; icon: string; emoji: string }
> = {
  All: { label: "All", icon: "public", emoji: "🪐" },
  Infrastructure: { label: "Infrastructure", icon: "build", emoji: "🛠️" },
  Media: { label: "Media", icon: "movie", emoji: "🎬" },
};

export const BETTER_LINK_FOLDERS_FIXTURES: LinkFolderFixture[] = [
  {
    label: "folder (11 items)",
    key: "folder-media",
    name: "Media Stack",
    collection: "Media",
    links: [
      { id: "fm-1", name: "Jellyfin", title: "Jellyfin", url: "https://jellyfin.local", iconUrl: selfhst("jellyfin") },
      { id: "fm-2", name: "Sonarr", title: "Sonarr", url: "https://sonarr.local", iconUrl: selfhst("sonarr") },
      { id: "fm-3", name: "Radarr", title: "Radarr", url: "https://radarr.local", iconUrl: selfhst("radarr") },
      { id: "fm-4", name: "Home Assistant", title: "Home Assistant", url: "https://ha.local:8123", iconUrl: selfhst("home-assistant") },
      { id: "fm-5", name: "AdGuard Home", title: "AdGuard Home", url: "https://dns.local", iconUrl: selfhst("adguard-home") },
      { id: "fm-6", name: "Grafana", title: "Grafana", url: "https://grafana.local", iconUrl: selfhst("grafana") },
      { id: "fm-7", name: "Proxmox VE", title: "Proxmox VE", url: "https://pve.local:8006", iconUrl: selfhst("proxmox") },
      { id: "fm-8", name: "TrueNAS", title: "TrueNAS", url: "https://nas.local", iconUrl: selfhst("truenas-scale") },
      { id: "fm-9", name: "Prowlarr", title: "Prowlarr", url: "https://prowlarr.local", iconUrl: selfhst("prowlarr") },
      { id: "fm-10", name: "Bazarr", title: "Bazarr", url: "https://bazarr.local", iconUrl: selfhst("bazarr") },
      { id: "fm-11", name: "Overseerr", title: "Overseerr", url: "https://overseerr.local", iconUrl: selfhst("overseerr") },
    ],
  },
  {
    label: "folder (3 items)",
    key: "folder-infra",
    name: "Infrastructure",
    collection: "Infrastructure",
    links: [
      { id: "tile-healthy", name: "Proxmox VE", title: "Proxmox VE", url: "https://pve.local:8006", iconUrl: selfhst("proxmox"), statusCheck: true },
      { id: "tile-disabled", name: "Grafana", title: "Grafana", url: "https://grafana.local", iconUrl: selfhst("grafana"), statusCheck: true },
      { id: "tile-offline", name: "TrueNAS", title: "TrueNAS", url: "https://nas.local", iconUrl: selfhst("truenas-scale"), statusCheck: true },
    ],
  },
];
