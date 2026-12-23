import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ShowcaseFrame } from "../components/ShowcaseFrame";

const COLOR_TOKENS = [
  { name: "--background", label: "background", fg: "--foreground" },
  { name: "--foreground", label: "foreground" },
  { name: "--primary", label: "primary", fg: "--primary-foreground" },
  { name: "--secondary", label: "secondary", fg: "--secondary-foreground" },
  { name: "--muted", label: "muted", fg: "--muted-foreground" },
  { name: "--accent", label: "accent", fg: "--accent-foreground" },
  { name: "--destructive", label: "destructive" },
  { name: "--card", label: "card", fg: "--card-foreground" },
  { name: "--popover", label: "popover", fg: "--popover-foreground" },
  { name: "--border", label: "border" },
  { name: "--input", label: "input" },
  { name: "--ring", label: "ring" },
];

const CHART_TOKENS = ["--chart-1", "--chart-2", "--chart-3", "--chart-4", "--chart-5"];

const RADIUS_TOKENS = [
  { name: "--radius-sm", css: "var(--radius-sm)", desc: "radius - 4px" },
  { name: "--radius-md", css: "var(--radius-md)", desc: "radius - 2px" },
  { name: "--radius-lg", css: "var(--radius-lg)", desc: "0.625rem" },
  { name: "--radius-xl", css: "var(--radius-xl)", desc: "radius + 4px" },
  { name: "--dw-radius-input", css: "var(--dw-radius-input)", desc: "0.375rem" },
  { name: "--dw-radius-card", css: "var(--dw-radius-card)", desc: "0.75rem" },
  { name: "--dw-radius-pill", css: "var(--dw-radius-pill)", desc: "9999px" },
];

const TYPE_SPECIMENS = [
  { label: "display", className: "text-3xl font-semibold tracking-tight", sample: "dashwise workspace" },
  { label: "heading", className: "text-xl font-semibold", sample: "system status" },
  { label: "subheading", className: "text-base font-medium", sample: "active integrations" },
  { label: "body", className: "text-sm", sample: "frosted panels layer semi-transparent surfaces over blurred backgrounds." },
  { label: "caption", className: "text-xs text-neutral-500 dark:text-neutral-400", sample: "updated 2 minutes ago" },
  { label: "mono", className: "font-mono text-sm tabular-nums", sample: "192.168.1.42:3000 · 99.94% · 14ms" },
];

export default function DesignSystemPage() {
  return (
    <div className="space-y-12">
      <header className="space-y-1.5 border-b border-neutral-200 pb-6 dark:border-neutral-800">
        <h1 className="text-2xl font-semibold text-neutral-950 dark:text-neutral-50">
          design system
        </h1>
        <p className="text-sm text-neutral-500 dark:text-neutral-400">
          live tokens and base primitives from <code>packages/ui/src/styles.css</code>.
        </p>
      </header>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">colors</h2>
        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {COLOR_TOKENS.map((token) => (
            <div
              key={token.name}
              className="overflow-hidden rounded-lg border border-neutral-200 dark:border-neutral-800"
            >
              <div
                className="flex h-16 items-end p-2.5 text-xs font-medium"
                style={{
                  backgroundColor: `var(${token.name})`,
                  color: token.fg ? `var(${token.fg})` : undefined,
                }}
              >
                {token.fg ? "Aa" : ""}
              </div>
              <div className="space-y-0.5 bg-white px-2.5 py-2 dark:bg-neutral-950">
                <div className="text-xs font-medium text-neutral-900 dark:text-neutral-100">
                  {token.label}
                </div>
                <code className="block font-mono text-[11px] text-neutral-500 dark:text-neutral-400">
                  {token.name}
                </code>
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-2 pt-2">
          <h3 className="text-xs font-medium text-neutral-500 dark:text-neutral-400">chart palette</h3>
          <div className="grid grid-cols-5 gap-2">
            {CHART_TOKENS.map((name) => (
              <div key={name} className="space-y-1">
                <div
                  className="h-10 rounded-md border border-neutral-200 dark:border-neutral-800"
                  style={{ backgroundColor: `var(${name})` }}
                />
                <code className="block font-mono text-[11px] text-neutral-500 dark:text-neutral-400">
                  {name}
                </code>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">frosted surfaces</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <ShowcaseFrame title="frosted-theme-dark" defaultSurface="frosted-dark">
            <div className="space-y-3">
              <div className="frosted dw-card p-4">
                <div className="text-sm font-medium">frosted panel</div>
                <p className="mt-1 text-xs opacity-80">
                  blur: var(--dw-blur) · border: white/10
                </p>
              </div>
              <div className="frosted-lite dw-tile p-3 text-xs">frosted-lite surface</div>
            </div>
          </ShowcaseFrame>

          <ShowcaseFrame title="frosted-theme-light" defaultSurface="frosted-light">
            <div className="space-y-3">
              <div className="frosted dw-card p-4">
                <div className="text-sm font-medium">frosted panel</div>
                <p className="mt-1 text-xs opacity-80">
                  blur: var(--dw-blur) · border: white/20
                </p>
              </div>
              <div className="frosted-lite dw-tile p-3 text-xs">frosted-lite surface</div>
            </div>
          </ShowcaseFrame>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">typography</h2>
        <div className="divide-y divide-neutral-200 rounded-lg border border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
          {TYPE_SPECIMENS.map((item) => (
            <div
              key={item.label}
              className="grid gap-2 px-4 py-3 sm:grid-cols-[120px_1fr] sm:items-baseline"
            >
              <span className="font-mono text-xs text-neutral-500 dark:text-neutral-400">
                {item.label}
              </span>
              <span className={item.className}>{item.sample}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">radii</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {RADIUS_TOKENS.map((item) => (
            <div
              key={item.name}
              className="flex items-center gap-3 rounded-lg border border-neutral-200 p-3 dark:border-neutral-800"
            >
              <div
                className="h-10 w-10 shrink-0 border border-neutral-400 bg-neutral-100 dark:border-neutral-600 dark:bg-neutral-800"
                style={{ borderRadius: item.css }}
              />
              <div className="min-w-0">
                <code className="block truncate font-mono text-xs">{item.name}</code>
                <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  {item.desc}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">base primitives</h2>

        <ShowcaseFrame title="buttons & badges">
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <Button>default</Button>
              <Button variant="secondary">secondary</Button>
              <Button variant="outline">outline</Button>
              <Button variant="ghost">ghost</Button>
              <Button variant="destructive">destructive</Button>
              <Button variant="link">link</Button>
              <Button size="sm">small</Button>
              <Button disabled>disabled</Button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge>default</Badge>
              <Badge variant="secondary">secondary</Badge>
              <Badge variant="outline">outline</Badge>
              <Badge variant="destructive">destructive</Badge>
            </div>
          </div>
        </ShowcaseFrame>

        <ShowcaseFrame title="inputs, switch & progress">
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="md-sample-input">service url</Label>
              <Input id="md-sample-input" placeholder="https://homelab.local" />
            </div>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label htmlFor="md-sample-switch">enable notifications</Label>
                <Switch id="md-sample-switch" defaultChecked />
              </div>
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span>storage usage</span>
                  <span className="font-mono tabular-nums">64%</span>
                </div>
                <Progress value={64} />
              </div>
            </div>
          </div>
        </ShowcaseFrame>

        <ShowcaseFrame title="card, tabs & dialog">
          <div className="grid gap-5 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>monitoring host</CardTitle>
                <CardDescription>example primitive card with default theme tokens.</CardDescription>
              </CardHeader>
              <CardContent>
                <Tabs defaultValue="overview">
                  <TabsList>
                    <TabsTrigger value="overview">overview</TabsTrigger>
                    <TabsTrigger value="metrics">metrics</TabsTrigger>
                  </TabsList>
                  <TabsContent value="overview" className="pt-2 text-xs text-muted-foreground">
                    all checks healthy · uptime 42d 7h
                  </TabsContent>
                  <TabsContent value="metrics" className="pt-2 font-mono text-xs text-muted-foreground">
                    cpu 12% · mem 4.2 / 16 gb
                  </TabsContent>
                </Tabs>
              </CardContent>
              <CardFooter className="justify-end gap-2">
                <Dialog>
                  <DialogTrigger asChild>
                    <Button variant="outline" size="sm">open dialog</Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>sample dialog</DialogTitle>
                      <DialogDescription>
                        live shadcn dialog primitive rendered with dashwise theme tokens.
                      </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                      <Button size="sm">confirm</Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </CardFooter>
            </Card>
          </div>
        </ShowcaseFrame>
      </section>
    </div>
  );
}
