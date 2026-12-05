package resources

import (
	"context"
	"testing"
	"time"
)

func TestResourceShortcutsDeclarativeProjectionAndSyncSafety(t *testing.T) {
	ctx := context.Background()
	store, _ := openTestResourceStore(t)

	// Upsert a dashwise.link and a monitoring.service.
	link, err := store.Upsert(ctx, Resource{
		Type: "dashwise.link", Provider: "dashwise", ProviderInstanceID: "links", ProviderResourceID: "l1", OwnerID: "user-1",
		Data: map[string]any{"title": "Proxmox", "description": "Homelab hypervisor", "icon": "si:proxmox", "url": "https://pve.local"},
	})
	if err != nil {
		t.Fatalf("upsert link: %v", err)
	}
	svc, err := store.Upsert(ctx, Resource{
		Type: "monitoring.service", Provider: "dashwise", ProviderInstanceID: "monitoring", ProviderResourceID: "s1", OwnerID: "user-1",
		Data: map[string]any{"name": "Grafana", "status": "up", "url": "https://grafana.local"},
	})
	if err != nil {
		t.Fatalf("upsert service: %v", err)
	}

	// By default, neither resource appears in shortcut projections.
	initial, err := store.ListShortcutProjections(ctx, "user-1")
	if err != nil {
		t.Fatalf("list initial projections: %v", err)
	}
	if len(initial) != 0 {
		t.Fatalf("expected 0 default projections, got %d", len(initial))
	}

	// Enable both; pin the monitoring service.
	enabled := true
	pinned := true
	if _, err := store.SetResourceShortcut(ctx, "user-1", link.ID, ResourceShortcutPatch{Enabled: &enabled}); err != nil {
		t.Fatalf("enable link shortcut: %v", err)
	}
	if _, err := store.SetResourceShortcut(ctx, "user-1", svc.ID, ResourceShortcutPatch{Enabled: &enabled, Pinned: &pinned}); err != nil {
		t.Fatalf("enable+pin service shortcut: %v", err)
	}
	if err := store.RecordResourceShortcutUsage(ctx, "user-1", svc.ID, time.Now().UTC().Format(time.RFC3339)); err != nil {
		t.Fatalf("record usage: %v", err)
	}

	// Provider re-syncs the monitoring service with updated status; overlay state must survive.
	if _, err := store.Upsert(ctx, Resource{
		Type: "monitoring.service", Provider: "dashwise", ProviderInstanceID: "monitoring", ProviderResourceID: "s1", OwnerID: "user-1",
		Data: map[string]any{"name": "Grafana", "status": "degraded", "url": "https://grafana.local"},
	}); err != nil {
		t.Fatalf("re-sync service: %v", err)
	}

	projections, err := store.ListShortcutProjections(ctx, "user-1")
	if err != nil {
		t.Fatalf("list projections: %v", err)
	}
	if len(projections) != 2 {
		t.Fatalf("expected 2 projections, got %d", len(projections))
	}
	// Pinned service should sort first and reflect updated declarative subtitle ("degraded").
	if projections[0].ResourceID != svc.ID || !projections[0].Pinned || projections[0].Title != "Grafana" || projections[0].Subtitle != "degraded" || projections[0].Action != "launch" || projections[0].UsageCount != 1 {
		t.Fatalf("unexpected first projection: %+v", projections[0])
	}
	if projections[1].ResourceID != link.ID || projections[1].Pinned || projections[1].Title != "Proxmox" || projections[1].Subtitle != "Homelab hypervisor" || projections[1].Icon != "si:proxmox" || projections[1].URL != "https://pve.local" {
		t.Fatalf("unexpected second projection: %+v", projections[1])
	}

	// Deleting a resource cascades and removes its shortcut projection.
	if err := store.Delete(ctx, "user-1", link.ID); err != nil {
		t.Fatalf("delete link: %v", err)
	}
	afterDelete, err := store.ListShortcutProjections(ctx, "user-1")
	if err != nil {
		t.Fatalf("list after delete: %v", err)
	}
	if len(afterDelete) != 1 || afterDelete[0].ResourceID != svc.ID {
		t.Fatalf("expected only svc after delete, got %+v", afterDelete)
	}
}
