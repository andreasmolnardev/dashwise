package jsruntime

import (
	"encoding/json"
	"fmt"
	"net/url"
	"strings"
)

// CapabilityManifest is the static manifest supplied before a bundle is evaluated.
type CapabilityManifest struct {
	ID           string       `json:"id"`
	Version      string       `json:"version"`
	Capabilities Capabilities `json:"capabilities"`
}
type Capabilities struct {
	Network       []string            `json:"network,omitempty"`
	Websockets    []string            `json:"websockets,omitempty"`
	Storage       bool                `json:"storage,omitempty"`
	Filesystem    map[string]string   `json:"filesystem,omitempty"`
	Resources     []string            `json:"resources,omitempty"`
	Activities    bool                `json:"activities,omitempty"`
	Notifications bool                `json:"notifications,omitempty"`
	MCP           map[string][]string `json:"mcp,omitempty"`
}

// PermissionDeniedError identifies an operation rejected at the host boundary.
type PermissionDeniedError struct {
	Operation string
	Detail    string
}

func (e *PermissionDeniedError) Error() string {
	return fmt.Sprintf("PermissionDeniedError: %s: %s", e.Operation, e.Detail)
}

// ParseCapabilityManifest validates a static manifest without executing a bundle.
func ParseCapabilityManifest(data []byte) (CapabilityManifest, error) {
	var m CapabilityManifest
	d := json.NewDecoder(strings.NewReader(string(data)))
	d.DisallowUnknownFields()
	if err := d.Decode(&m); err != nil {
		return m, err
	}
	var extra any
	if err := d.Decode(&extra); err == nil {
		return m, fmt.Errorf("unexpected trailing JSON")
	} else if err.Error() != "EOF" {
		return m, err
	}
	if strings.TrimSpace(m.ID) == "" || strings.TrimSpace(m.Version) == "" {
		return m, fmt.Errorf("manifest id and version are required")
	}
	for _, hosts := range [][]string{m.Capabilities.Network, m.Capabilities.Websockets} {
		for _, h := range hosts {
			if h != "instance_url" && (h == "" || strings.ContainsAny(h, "/:@?#* ")) {
				return m, fmt.Errorf("invalid allowed host %q", h)
			}
		}
	}
	for name, mode := range m.Capabilities.Filesystem {
		if strings.TrimSpace(name) == "" || (mode != "read" && mode != "readwrite") {
			return m, fmt.Errorf("invalid filesystem binding %q", name)
		}
	}
	for _, name := range m.Capabilities.Resources {
		if !validIdentifier(name) {
			return m, fmt.Errorf("invalid resource collection %q", name)
		}
	}
	for server, tools := range m.Capabilities.MCP {
		if strings.TrimSpace(server) == "" || len(tools) == 0 {
			return m, fmt.Errorf("invalid MCP server %q", server)
		}
		for _, tool := range tools {
			if strings.TrimSpace(tool) == "" {
				return m, fmt.Errorf("invalid MCP tool")
			}
		}
	}
	return m, nil
}
func containsString(items []string, target string) bool {
	for _, s := range items {
		if s == target {
			return true
		}
	}
	return false
}
func allowedURL(hosts []string, raw, instanceURL string) bool {
	u, err := url.Parse(raw)
	if err != nil || u.Hostname() == "" || u.User != nil {
		return false
	}
	for _, h := range hosts {
		if h == "instance_url" {
			v, e := url.Parse(instanceURL)
			if e == nil && strings.EqualFold(v.Host, u.Host) && ((v.Scheme == u.Scheme) || (v.Scheme == "http" && u.Scheme == "ws") || (v.Scheme == "https" && u.Scheme == "wss")) {
				return true
			}
		} else if strings.EqualFold(h, u.Hostname()) {
			return true
		}
	}
	return false
}

// CheckPermission checks one host operation against the instance's static grants.
func CheckPermission(c Capabilities, operation string, args []any, instanceURL string) error {
	parts := strings.Split(operation, ".")
	allowed := false
	arg := func(n int) string {
		if n < len(args) {
			if s, ok := args[n].(string); ok {
				return s
			}
		}
		return ""
	}
	switch parts[0] {
	case "http":
		allowed = allowedURL(c.Network, arg(0), instanceURL)
	case "websocket":
		allowed = operation == "websocket.connect" && allowedURL(c.Websockets, arg(0), instanceURL)
	case "storage":
		allowed = c.Storage
	case "resources":
		allowed = len(parts) == 3 && containsString(c.Resources, parts[1])
	case "activities":
		allowed = c.Activities
	case "notifications":
		allowed = c.Notifications && operation == "notifications.send"
	case "mcp":
		allowed = operation == "mcp.call" && containsString(c.MCP[arg(0)], arg(1))
	case "filesystem":
		mode := c.Filesystem[arg(0)]
		allowed = mode == "readwrite" || (mode == "read" && (operation == "filesystem.read" || operation == "filesystem.watch"))
	case "secrets", "actions", "events":
		allowed = true // independently scoped by the host
	}
	if !allowed {
		return &PermissionDeniedError{Operation: operation, Detail: "capability is not granted"}
	}
	return nil
}
