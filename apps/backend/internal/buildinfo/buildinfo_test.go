package buildinfo

import "testing"

func TestFallbacks(t *testing.T) {
	v, b, c, d, ch := Version, Branch, CommitSHA, BuildDate, Channel
	defer func() { Version, Branch, CommitSHA, BuildDate, Channel = v, b, c, d, ch }()
	Version, Branch, CommitSHA, BuildDate, Channel = "", "", "", "", "invalid"
	got := Current()
	if got != (Info{"dev", "unknown", "unknown", "unknown", "dev"}) {
		t.Fatalf("unexpected fallback: %+v", got)
	}
}
