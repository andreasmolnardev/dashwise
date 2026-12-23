import { useState } from "react";
import { PageSwitcherPopover } from "@dashwise/ui";
import { ShowcaseFrame } from "../components/ShowcaseFrame";

const INITIAL_PAGES = ["home", "media", "homelab"];

export default function PageSwitcherPopoverShowcase() {
  const [pages, setPages] = useState(INITIAL_PAGES);
  const [page, setPage] = useState("home");
  const [defaultPage, setDefaultPage] = useState("home");
  const [lastAction, setLastAction] = useState("none");

  return (
    <ShowcaseFrame
      title="page switcher popover"
      description="Click the trigger to switch pages, mark a default, or inspect row actions."
      defaultSurface="frosted-dark"
      code={`import { PageSwitcherPopover } from "@dashwise/ui";

<PageSwitcherPopover
  page={page}
  pages={pages}
  defaultPage={defaultPage}
  onSelect={setPage}
  onCreate={() => {}}
  onRename={(p) => {}}
  onSetDefault={setDefaultPage}
  onDelete={(p) => {}}
  onOpenFrame={() => {}}
/>`}
    >
      <div className="flex flex-col items-start gap-4 pt-4">
        <PageSwitcherPopover
          page={page}
          pages={pages}
          defaultPage={defaultPage}
          onSelect={(next) => {
            setPage(next);
            setLastAction(`select:${next}`);
          }}
          onCreate={() => {
            const name = `page-${pages.length + 1}`;
            setPages((prev) => [...prev, name]);
            setLastAction(`create:${name}`);
          }}
          onRename={(target) => setLastAction(`rename:${target}`)}
          onSetDefault={(target) => {
            setDefaultPage(target);
            setLastAction(`default:${target}`);
          }}
          onDelete={(target) => {
            setPages((prev) => prev.filter((p) => p !== target));
            setLastAction(`delete:${target}`);
          }}
          onOpenFrame={() => setLastAction("open-smart-frame")}
        />
        <span className="font-mono text-xs opacity-70">
          active: {page} · default: {defaultPage} · last action: {lastAction}
        </span>
      </div>
    </ShowcaseFrame>
  );
}
