package builtinactivities

import (
	"fmt"
	"sort"
)

// Item is an active item ready for presentation. GroupKey and State together
// identify a summary; use distinct state labels for running and failed work.
// Singular and Plural are complete descriptions, such as "backup running"
// and "backups running". Empty GroupKey keeps each item separate.
type Item struct {
	ID           string
	DefinitionID string
	GroupKey     string
	State        string
	Singular     string
	Plural       string
	Severity     string // info, success, warning, or error
}

// Pill is a summary of one or more items. IDs preserve input order so callers
// can resolve the underlying activities and their actions.
type Pill struct {
	DefinitionID string   `json:"definitionId"`
	GroupKey     string   `json:"groupKey,omitempty"`
	State        string   `json:"state,omitempty"`
	Text         string   `json:"text"`
	Severity     string   `json:"severity"`
	Priority     int      `json:"priority"`
	IDs          []string `json:"ids"`
}

func severityRank(s string) int {
	switch s {
	case "error":
		return 3
	case "warning":
		return 2
	case "success":
		return 1
	default:
		return 0
	}
}

// Aggregate filters disabled and unknown definitions and groups related items.
// Error severity is retained when any member reports an error; errors sort
// ahead of other pills, then by configured priority. Equal ranks are stable.
func Aggregate(items []Item, definitions []Definition) []Pill {
	defs := make(map[string]Definition, len(definitions))
	for _, d := range definitions {
		defs[d.ID] = d
	}
	type group struct{ definition, key, state string }
	indices := make(map[group]int)
	var pills []Pill
	var labels [][2]string
	for _, item := range items {
		d, ok := defs[item.DefinitionID]
		if !ok || !d.Enabled {
			continue
		}
		key := group{item.DefinitionID, item.GroupKey, item.State}
		index, found := indices[key]
		if item.GroupKey == "" {
			found = false
		}
		if !found {
			index = len(pills)
			pills = append(pills, Pill{DefinitionID: item.DefinitionID, GroupKey: item.GroupKey, State: item.State, Severity: item.Severity, Priority: d.Priority})
			labels = append(labels, [2]string{item.Singular, item.Plural})
			if item.GroupKey != "" {
				indices[key] = index
			}
		}
		p := &pills[index]
		p.IDs = append(p.IDs, item.ID)
		if severityRank(item.Severity) > severityRank(p.Severity) {
			p.Severity = item.Severity
		}
	}
	for i := range pills {
		n := len(pills[i].IDs)
		label := labels[i][1]
		if n == 1 || label == "" {
			label = labels[i][0]
		}
		pills[i].Text = fmt.Sprintf("%d %s", n, label)
	}
	sort.SliceStable(pills, func(i, j int) bool {
		ei, ej := pills[i].Severity == "error", pills[j].Severity == "error"
		if ei != ej {
			return ei
		}
		return pills[i].Priority > pills[j].Priority
	})
	return pills
}

// Cap returns up to max pills and the number hidden. A negative max is
// treated as zero. The returned slice does not share its backing array.
func Cap(pills []Pill, max int) (visible []Pill, overflow int) {
	if max < 0 {
		max = 0
	}
	if max > len(pills) {
		max = len(pills)
	}
	return append([]Pill{}, pills[:max]...), len(pills) - max
}
