package jsruntime

import (
	"errors"
	"testing"
)

func TestCapabilityDefaultDeny(t *testing.T) {
	for _, op := range []string{"http.fetch", "websocket.connect", "storage.get", "resources.devices.get", "activities.publish", "notifications.send", "mcp.call", "filesystem.read"} {
		err := CheckPermission(Capabilities{}, op, []any{"https://example.com"}, "")
		var denied *PermissionDeniedError
		if !errors.As(err, &denied) || denied.Operation != op {
			t.Fatalf("%s: %v", op, err)
		}
	}
}
func TestCapabilityAllowlist(t *testing.T) {
	c := Capabilities{Network: []string{"instance_url"}, Resources: []string{"devices"}}
	if err := CheckPermission(c, "http.fetch", []any{"https://example.com/path"}, "https://example.com"); err != nil {
		t.Fatal(err)
	}
	if err := CheckPermission(c, "http.fetch", []any{"https://example.com.evil/path"}, "https://example.com"); err == nil {
		t.Fatal("allowed foreign host")
	}
	if err := CheckPermission(c, "resources.devices.get", nil, ""); err != nil {
		t.Fatal(err)
	}
}
func TestParseCapabilityManifest(t *testing.T) {
	if _, err := ParseCapabilityManifest([]byte(`{"id":"x","version":"1","capabilities":{"network":["https://bad"]}}`)); err == nil {
		t.Fatal("accepted invalid host")
	}
}
