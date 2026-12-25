import { Info } from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import config from "@/lib/config";
import { Icon } from "@iconify-icon/react";
import { useState, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import LocationSelectFormComponent from "@/components/settings/LocationSelectForm";
import useAuth from "@/context/useAuth";
import type { LocalizationPreferences } from "@dashwise/types/sdk";
import { deleteUnusedHomeLinkGroupsAction, runPullIconsAction, wipeUserLinksAction } from '@/lib/apiClient';

type TimeFormatValue = "24-hour" | "12-hour";

const LOCALIZATION_PREFERENCE_KEYS = new Set([
  "dateFormat",
  "language",
  "locale",
  "timeFormat",
  "weatherLocation",
  "weatherUnit",
]);

function normalizeTimeFormat(value: unknown): TimeFormatValue {
  if (value === "12-hour" || value === "12h" || value === 12 || value === "12") {
    return "12-hour";
  }
  return "24-hour";
}

const DATE_FORMAT_OPTIONS = [
  "DD-MM-YYYY",
  "DD.MM.YYYY",
  "MM-DD-YYYY",
  "YYYY-MM-DD",
  "ddd DD-MM-YYYY",
] as const;

export default function GeneralSettingsPage() {
  const [isRefreshingIcons, setIsRefreshingIcons] = useState(false);
  const [isWipingUserLinks, setIsWipingUserLinks] = useState(false);
  const [wipeResult, setWipeResult] = useState<string | null>(null);
  const [isDeletingUnusedGroups, setIsDeletingUnusedGroups] = useState(false);
  const [unusedGroupsResult, setUnusedGroupsResult] = useState<string | null>(null);
  const { token, withAuth } = useAuth();

  async function handleRefreshIcons() {
    if (isRefreshingIcons) return;

    try {
      setIsRefreshingIcons(true);
      await runPullIconsAction({ token });
    } catch (error) {
      console.error("Failed to refresh icons", error);
    } finally {
      setIsRefreshingIcons(false);
    }
  }

  async function handleDeleteUnusedGroups() {
    if (isDeletingUnusedGroups) return;

    try {
      setIsDeletingUnusedGroups(true);
      setUnusedGroupsResult(null);
      const result = await withAuth((auth) => deleteUnusedHomeLinkGroupsAction(auth));
      const count = result.deletedGroups.length;
      setUnusedGroupsResult(count ? `Deleted ${count} unused link group${count === 1 ? "" : "s"}.` : "No unused link groups found.");
    } catch (error) {
      console.error("Failed to delete unused link groups", error);
      setUnusedGroupsResult(error instanceof Error ? error.message : "Failed to delete unused link groups.");
    } finally {
      setIsDeletingUnusedGroups(false);
    }
  }

  async function handleWipeUserLinks() {
    if (isWipingUserLinks) return;

    try {
      setIsWipingUserLinks(true);
      setWipeResult(null);
      const result = await withAuth((auth) => wipeUserLinksAction(auth));
      setWipeResult(`Wiped ${result.deletedItems} links from ${result.deletedCollections} lists.`);
    } catch (error) {
      console.error("Failed to wipe user links", error);
      setWipeResult(error instanceof Error ? error.message : "Failed to wipe user links.");
    } finally {
      setIsWipingUserLinks(false);
    }
  }

  return <> <h1 className="text-3xl font-semibold mb-4">General</h1>

    <div className="space-y-2">
      <h2 className="text-xl font-semibold">App Info</h2>
      <div className="content space-y-2 frosted rounded-md p-2 flex flex-col">
        <div className="flex items-center justify-center gap-5"> <img src="/dashwise-icon.png" className="h-14" /> <span><span className="font-semibold text-center text-2xl">{config.instance_name || "Dashwise"}</span> <br /> Version {config.version}</span></div>
        <ul className="col-span-full flex gap-2 justify-center my-2">
          <li className="frosted rounded-md px-2 py-1 font-medium min-w-40 text-center"><a href="https://github.com/andreasmolnardev/dashwise-next" className="hover:text-primary">GitHub Repo</a></li>
          <li className="frosted rounded-md px-2 py-1 font-medium min-w-40 text-center"><a href="https://github.com/andreasmolnardev/dashwise-next/issues" className="hover:text-primary">GitHub Issues</a></li>
          <li className="frosted rounded-md px-2 py-1 font-medium min-w-40 text-center"><a href="https://github.com/sponsors/andreasmolnardev/" className="hover:text-primary">Support this project</a></li>
        </ul>
      </div>
      <h2 className="text-xl font-semibold">External data</h2>
      <div
        className="content space-y-2 rounded-md p-2 flex items-center gap-2 group cursor-pointer"
        onClick={handleRefreshIcons}
      >
        <Icon icon="fa6-solid:arrows-rotate" className="p-0 m-0 group-hover:text-primary" />
        {isRefreshingIcons ? "Refreshing icons..." : "Refresh icons"}
      </div>
      {import.meta.env.DEV && (
        <div className="content grid grid-cols-[auto_1fr_auto] font-medium gap-2 items-center">
          <h2 className="text-xl font-semibold col-span-full">Development</h2>
          <AlertDialog>
            <AlertDialogTrigger className="grid grid-cols-subgrid border border-transparent hover-frosted items-center col-span-full p-1.5 rounded-md gap-2">
              <Icon icon="fa6-solid:trash" />
              <div className="text-left">
                <p>Wipe user links</p>
                {wipeResult && <p className="text-sm font-normal text-white/70">{wipeResult}</p>}
              </div>
              <Icon icon="fa6-solid:caret-right" />
            </AlertDialogTrigger>
            <AlertDialogContent className="frosted text-foreground">
              <AlertDialogHeader>
                <AlertDialogTitle>Wipe user links?</AlertDialogTitle>
                <AlertDialogDescription>
                  This permanently deletes all user-created lists, folders, and links. Home links will be kept.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={isWipingUserLinks}>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  variant="destructive"
                  onClick={() => void handleWipeUserLinks()}
                  disabled={isWipingUserLinks}
                >
                  {isWipingUserLinks ? "Wiping links..." : "Wipe user links"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      )}
      <h2 className="text-xl font-semibold">Defaults</h2>
      <h3 className="text-lg font-medium">Links</h3>
      <div
        className={
          "flex border border-transparent items-center col-span-full p-1.5 rounded-md gap-2"
        }
      >
        <Icon icon="fa6-solid:window-restore" />
        <p className="w-full font-medium">Open Behaviour</p>

        <div className="flex items-center gap-2">
          <LinkOpeningBehaviourSelect />
        </div>
      </div>
      <AlertDialog>
        <AlertDialogTrigger className="grid w-full grid-cols-[auto_1fr_auto] border border-transparent hover-frosted items-center p-1.5 rounded-md gap-2 text-left">
          <Icon icon="fa6-solid:trash" />
          <div>
            <p className="font-medium">Delete unused link groups</p>
            {unusedGroupsResult && <p className="text-sm font-normal text-white/70">{unusedGroupsResult}</p>}
          </div>
          <Icon icon="fa6-solid:caret-right" />
        </AlertDialogTrigger>
        <AlertDialogContent className="frosted text-foreground">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete unused link groups?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently deletes empty link groups and their empty nested folders. Groups containing links will be kept.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeletingUnusedGroups}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => void handleDeleteUnusedGroups()}
              disabled={isDeletingUnusedGroups}
            >
              {isDeletingUnusedGroups ? "Deleting groups..." : "Delete unused groups"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <h3 className="text-lg font-medium">Weather</h3>
      <div
        className={
          "flex border border-transparent items-center col-span-full p-1.5 rounded-md gap-2"
        }
      >
        <Icon icon="fa6-solid:temperature-empty" />
        <p className="w-full font-medium">Temperature Unit</p>

        <div className="flex items-center gap-2 px-12">
          <WeatherUnitSelector />
        </div>
      </div>
      <div
        className={
          "flex border border-transparent items-center col-span-full p-1.5 rounded-md gap-2"
        }
      >
        <Icon icon="fa6-solid:location-dot" />
        <p className="w-full font-medium">Location</p>

        <div className="flex items-center gap-2 px-2">
          <WeatherLocationSelector />
        </div>
      </div>

      <h3 className="text-lg font-medium">Localization</h3>
      <LocalizationSettings />

      <h2 className="text-xl font-semibold pt-2">Accessibility</h2>
      <AccessibilitySettings />
    </div>
  </>;
}

function AccessibilitySettings() {
  const { user, updateUserProperty } = useAuth();
  const savedSensitivity =
    typeof user?.accessibilityPreferences?.carouselScrollSensitivity === "number"
      ? user.accessibilityPreferences.carouselScrollSensitivity
      : 1;
  const [sensitivity, setSensitivity] = useState<number>(savedSensitivity);

  useEffect(() => {
    setSensitivity(savedSensitivity);
  }, [savedSensitivity]);

  async function handleSave(next: number) {
    await updateUserProperty("accessibilityPreferences", {
      ...(user?.accessibilityPreferences || {}),
      carouselScrollSensitivity: next,
    });
  }

  return (
    <div className="flex border border-transparent items-center col-span-full p-1.5 rounded-md gap-4">
      <Icon icon="fa6-solid:computer-mouse" />
      <div className="flex w-full items-center gap-1.5">
        <p className="font-medium">Carousel Scroll Sensitivity</p>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              aria-label="About carousel scroll sensitivity"
              className="inline-flex items-center justify-center text-white/55 transition-colors hover:text-white focus:outline-none"
            >
              <Info className="h-3.5 w-3.5" />
            </button>
          </TooltipTrigger>
          <TooltipContent>
            Adjusts how much trackpad or wheel movement is required to switch link pages and groups.
          </TooltipContent>
        </Tooltip>
      </div>
      <div className="flex items-center gap-3 min-w-52">
        <Slider
          min={0.5}
          max={2}
          step={0.1}
          value={[sensitivity]}
          onValueChange={([v]) => {
            if (typeof v === "number") setSensitivity(v);
          }}
          onValueCommit={([v]) => {
            if (typeof v === "number") void handleSave(v);
          }}
          className="flex-1"
        />
        <span className="min-w-10 text-right font-mono text-xs text-white/80">
          {sensitivity.toFixed(1)}×
        </span>
      </div>
    </div>
  );
}

function LocalizationSettings() {
  const { user, updateUserProperty } = useAuth();

  const globalConfig = user?.localizationPreferences ?? {};
  const timeFormat = normalizeTimeFormat(globalConfig?.timeFormat ?? globalConfig?.["time-format"]);
  const dateFormat = globalConfig?.dateFormat ?? "DD-MM-YYYY";

  async function updateGlobal(patch: Partial<LocalizationPreferences>) {
    await updateUserProperty(
      "localizationPreferences",
      {
        ...(user?.localizationPreferences || {}),
        ...Object.fromEntries(
          Object.entries(patch).filter(([key]) => LOCALIZATION_PREFERENCE_KEYS.has(key))
        ),
      }
    );
  }

  return (
    <>
      <div className="flex border border-transparent items-center col-span-full p-1.5 rounded-md gap-2">
        <Icon icon="fa6-solid:clock" />
        <p className="w-full font-medium">Time format</p>

        <Select
          value={timeFormat}
          onValueChange={(value) => {
            const next = value as TimeFormatValue;
            const legacy = next === "12-hour" ? "12h" : "24h";
            updateGlobal({ timeFormat: next, "time-format": legacy });
          }}
        >
          <SelectTrigger className="w-44 frosted">
            <SelectValue placeholder="Select time format" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="24-hour">24-hour</SelectItem>
            <SelectItem value="12-hour">12-hour</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="flex border border-transparent items-center col-span-full p-1.5 rounded-md gap-2">
        <Icon icon="fa6-solid:calendar" />
        <p className="w-full font-medium">Date format</p>

        <Select
          value={dateFormat}
          onValueChange={(value) => updateGlobal({ dateFormat: value })}
        >
          <SelectTrigger className="w-52 frosted">
            <SelectValue placeholder="Select date format" />
          </SelectTrigger>
          <SelectContent>
            {DATE_FORMAT_OPTIONS.map((option) => (
              <SelectItem key={option} value={option}>
                {option}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </>
  );
}

function WeatherUnitSelector() {
  const { user, updateUserProperty } = useAuth();
  const value = user?.localizationPreferences?.weatherUnit ?? "c";

  async function handleChange(unit: "c" | "f") {
    await updateUserProperty("localizationPreferences", {
      ...(user?.localizationPreferences || {}),
      weatherUnit: unit,
    });
  }

  return (
    <div className="flex gap-2 frosted rounded-full text-(--text-on-frosted) px-2 py-1">
      <button
        onClick={() => handleChange("c")}
        className={`
        rounded-full px-2 py-1
        ${value === "c" ? "bg-white/20" : ""}
      `}
      >
        °C
      </button>

      <button
        onClick={() => handleChange("f")}
        className={`
        rounded-full px-2 py-1
        ${value === "f" ? "bg-white/20" : ""}
      `}
      >
        °F
      </button>
    </div>
  );
};


function WeatherLocationSelector() {
  const { user, updateUserProperty } = useAuth();
  const [open, setOpen] = useState(false);

  // derive current global location (if any)
  const currentGlobal = useMemo(() => {
    const raw = user?.localizationPreferences?.weatherLocation;
    if (!raw) return { displayName: "", coordinates: "" };
    try {
      const parsed = JSON.parse(raw);
      return { displayName: parsed.name ?? "", coordinates: `${parsed.lat}, ${parsed.lon}` };
    } catch {
      // fallback if stored with single quotes or other oddities
      try {
        const parsed = JSON.parse(raw.replaceAll("'", '"'));
        return { displayName: parsed.name ?? "", coordinates: `${parsed.lat}, ${parsed.lon}` };
      } catch {
        return { displayName: "", coordinates: "" };
      }
    }
  }, [user?.localizationPreferences?.weatherLocation]);

  const [value, setValue] = useState<{ displayName: string; coordinates: string }>(currentGlobal);

  // keep local state in sync if global changes externally
  useEffect(() => setValue(currentGlobal), [currentGlobal]);

  async function handleSave() {
    // prepare a stable object to store in config.global.weatherLocation
    const coords = (value.coordinates || "").split(",").map((s) => s.trim());
    const lat = coords[0] ?? "";
    const lon = coords[1] ?? "";
    const name = (value.displayName || "").split(",")[0]?.trim() || "";

    const nextWeatherLocation = JSON.stringify({ name, lat, lon });

    try {
      await updateUserProperty("localizationPreferences", {
        ...(user?.localizationPreferences || {}),
        weatherLocation: nextWeatherLocation,
      });
      setOpen(false);
    } catch (err) {
      console.error("Failed to update weatherLocation", err);
    }
  }

  return (
    <>

      <Dialog open={open} onOpenChange={(v) => setOpen(Boolean(v))}>
        <DialogTrigger asChild>
          <Button onClick={() => setOpen(true)} variant="outline" className="rounded-full">Edit weather location</Button>
        </DialogTrigger>
        <DialogContent className="max-h-[80vh] overflow-auto frosted text-foreground">
          <DialogHeader>
            <DialogTitle>Set global weather location</DialogTitle>
          </DialogHeader>

          <div className="py-4">
            <LocationSelectFormComponent value={value} onChange={setValue} />
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function LinkOpeningBehaviourSelect() {
  const { user, updateUserProperty } = useAuth();
  const value = user?.searchPreferences?.linkOpenBehaviour ?? "sametab";

  async function handleChange(setting: "newtab" | "sametab") {
    await updateUserProperty("searchPreferences", {
      ...(user?.searchPreferences || {}),
      linkOpenBehaviour: setting,
    });
  }

  return (
    <div className="flex gap-2 frosted rounded-full text-(--text-on-frosted) px-2 py-1">
      <button
        onClick={() => handleChange("sametab")}
        className={`
        rounded-full px-2 py-1 whitespace-nowrap
        ${value === "sametab" ? "bg-white/20" : ""}
      `}
      >
        Same Tab
      </button>

      <button
        onClick={() => handleChange("newtab")}
        className={`
        rounded-full px-2 py-1 whitespace-nowrap
        ${value === "newtab" ? "bg-white/20" : ""}
      `}
      >
        New Tab
      </button>
    </div>
  );

}
