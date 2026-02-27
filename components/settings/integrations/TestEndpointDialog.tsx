"use client";

import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { EndpointTestResult } from "@/lib/integrations/types";

type Props = {
	open: boolean;
	testing: boolean;
	testError: string | null;
	testResult: EndpointTestResult | null;
	testingTarget: string | null;
	onOpenChange: (open: boolean) => void;
};

export function TestEndpointDialog({
	open,
	testing,
	testError,
	testResult,
	testingTarget,
	onOpenChange,
}: Props) {
	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="max-w-3xl frosted text-(--text-primary)">
				<DialogHeader>
					<DialogTitle>Endpoint test{testingTarget ? ` · ${testingTarget}` : ""}</DialogTitle>
					<DialogDescription className="text-sm text-muted-foreground">
						Shows the request that was sent and the response returned by the integration endpoint.
					</DialogDescription>
				</DialogHeader>
				<div className="space-y-4">
					{testing ? <p className="text-sm text-muted-foreground">Testing the endpoint…</p> : null}
					{testError ? <p className="text-sm text-destructive-foreground">{testError}</p> : null}
					{testResult ? (
						<Accordion
							type="single"
							collapsible
							defaultValue="request"
							className="space-y-3 rounded-2xl border border-border/70 bg-background/60 p-4 text-[0.75rem]"
						>
							<AccordionItem value="request">
								<AccordionTrigger className="text-sm font-semibold">
									Request · {testResult.request.method} {testResult.endpoint.url}
								</AccordionTrigger>
								<AccordionContent className="space-y-4">
									<div className="space-y-2">
										<p className="font-semibold">Headers</p>
										<div className="grid gap-1 text-muted-foreground">
											{Object.entries(testResult.request.headers).map(([key, value]) => (
												<div key={key} className="flex justify-between">
													<span>{key}</span>
													<span className="font-mono">{value}</span>
												</div>
											))}
										</div>
									</div>
									<div className="space-y-1">
										<p className="font-semibold">Body</p>
										<pre className="rounded border border-border/70 bg-background/70 p-2 text-xs">
											{testResult.request.body ?? "—"}
										</pre>
									</div>
								</AccordionContent>
							</AccordionItem>
							<AccordionItem value="response">
								<AccordionTrigger className="text-sm font-semibold">
									Response · {testResult.response.status} {testResult.response.statusText}
								</AccordionTrigger>
								<AccordionContent className="space-y-4">
									<div className="space-y-2">
										<p className="font-semibold">Headers</p>
										<div className="grid gap-1 text-muted-foreground">
											{Object.entries(testResult.response.headers).map(([key, value]) => (
												<div key={key} className="flex justify-between">
													<span>{key}</span>
													<span className="font-mono">{value}</span>
												</div>
											))}
										</div>
									</div>
									<div className="space-y-1">
										<p className="font-semibold">Body</p>
										<pre className="rounded border border-border/70 bg-background/70 p-2 text-xs">
											{testResult.response.body || "—"}
										</pre>
									</div>
									{testResult.response.parsedBody ? (
										<div className="space-y-1">
											<p className="font-semibold">Parsed JSON</p>
											<pre className="rounded border border-border/70 bg-background/70 p-2 text-xs">
												{JSON.stringify(testResult.response.parsedBody, null, 2)}
											</pre>
										</div>
									) : null}
								</AccordionContent>
							</AccordionItem>
						</Accordion>
					) : null}
				</div>
				<DialogFooter>
					<Button variant="outline" onClick={() => onOpenChange(false)} disabled={testing}>
						Close
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
