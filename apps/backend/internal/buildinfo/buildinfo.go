// Package buildinfo describes the provenance embedded in a Dashwise binary.
package buildinfo

import "strings"

var Version = "dev"
var Branch = "unknown"
var CommitSHA = "unknown"
var BuildDate = "unknown"
var Channel = "dev"

type Info struct {
	Version   string `json:"version"`
	Branch    string `json:"branch"`
	CommitSHA string `json:"commitSha"`
	BuildDate string `json:"buildDate"`
	Channel   string `json:"channel"`
}

func Current() Info {
	fallback := func(value, def string) string {
		if strings.TrimSpace(value) == "" {
			return def
		}
		return value
	}
	channel := fallback(Channel, "dev")
	if channel != "stable" && channel != "experimental" && channel != "dev" {
		channel = "dev"
	}
	return Info{fallback(Version, "dev"), fallback(Branch, "unknown"), fallback(CommitSHA, "unknown"), fallback(BuildDate, "unknown"), channel}
}
