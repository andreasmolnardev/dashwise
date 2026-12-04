package builtinactivities

import (
	"reflect"
	"testing"
)

func TestDefaultCatalog(t *testing.T) {
	want := map[string]bool{"monitoring.issues": true, "weather.warnings": true, "notifications.high-priority": true, "integrations.connection-failures": true, "jobs.issues": true, "news.feed-failures": true, "integrations.updates": true, "weather.precipitation": true, "calendar.upcoming": true, "notifications.unread": true, "dashwise.update": false, "sun.events": false}
	catalog := DefaultCatalog()
	if len(catalog) != len(want) {
		t.Fatalf("got %d definitions, want %d", len(catalog), len(want))
	}
	for _, d := range catalog {
		enabled, ok := want[d.ID]
		if !ok || d.Enabled != enabled || d.Category == "" || d.Title == "" {
			t.Errorf("unexpected definition: %+v", d)
		}
		delete(want, d.ID)
	}
	if len(want) != 0 {
		t.Errorf("missing definitions: %v", want)
	}
	catalog[0].Title = "changed"
	if DefaultCatalog()[0].Title == "changed" {
		t.Fatal("catalog was shared")
	}
}

func TestPreferences(t *testing.T) {
	catalog := DefaultCatalog()
	enabled, priority := true, 200
	got := ApplyPreferences(catalog, map[string]Preference{"sun.events": {Enabled: &enabled, Priority: &priority}, "monitoring.issues": {Enabled: new(bool)}})
	if got[0].ID != "sun.events" || !got[0].Enabled || got[0].Priority != 200 {
		t.Fatalf("override: %+v", got[0])
	}
	for _, d := range got {
		if d.ID == "monitoring.issues" && d.Enabled {
			t.Fatal("toggle not applied")
		}
	}
	if !catalog[0].Enabled || catalog[0].ID != "monitoring.issues" {
		t.Fatal("mutated input")
	}
}

func TestAggregateAndCap(t *testing.T) {
	defs := []Definition{{ID: "jobs", Enabled: true, Priority: 10}, {ID: "other", Enabled: true, Priority: 100}, {ID: "off", Enabled: false}}
	items := []Item{
		{ID: "a", DefinitionID: "jobs", GroupKey: "backups", State: "running", Singular: "backup running", Plural: "backups running", Severity: "info"},
		{ID: "b", DefinitionID: "jobs", GroupKey: "backups", State: "running", Singular: "backup running", Plural: "backups running", Severity: "warning"},
		{ID: "c", DefinitionID: "jobs", GroupKey: "backups", State: "running", Singular: "backup running", Plural: "backups running", Severity: "info"},
		{ID: "d", DefinitionID: "jobs", GroupKey: "backups", State: "failed", Singular: "backup failed", Plural: "backups failed", Severity: "warning"},
		{ID: "e", DefinitionID: "jobs", GroupKey: "backups", State: "failed", Singular: "backup failed", Plural: "backups failed", Severity: "error"},
		{ID: "f", DefinitionID: "other", Singular: "alert", Severity: "info"},
		{ID: "g", DefinitionID: "off"}, {ID: "h", DefinitionID: "unknown"},
	}
	got := Aggregate(items, defs)
	if len(got) != 3 {
		t.Fatalf("pills: %+v", got)
	}
	if got[0].Text != "2 backups failed" || got[0].Severity != "error" || !reflect.DeepEqual(got[0].IDs, []string{"d", "e"}) {
		t.Errorf("error escalation: %+v", got[0])
	}
	if got[1].Text != "1 alert" || got[2].Text != "3 backups running" || got[2].Severity != "warning" {
		t.Errorf("ordering or grouping: %+v", got)
	}
	visible, overflow := Cap(got, 2)
	if len(visible) != 2 || overflow != 1 {
		t.Errorf("cap: %v %d", visible, overflow)
	}
	visible[0].Text = "changed"
	if got[0].Text == "changed" {
		t.Fatal("cap shared slice")
	}
	visible, overflow = Cap(got, -1)
	if len(visible) != 0 || overflow != 3 {
		t.Errorf("negative cap: %v %d", visible, overflow)
	}
}
