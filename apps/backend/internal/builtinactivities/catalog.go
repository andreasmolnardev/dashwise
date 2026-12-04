// Package builtinactivities describes built-in activity preferences and
// provides presentation helpers. Producers remain responsible for publishing
// and clearing activity records.
package builtinactivities

import "sort"

// Definition describes one independently configurable built-in activity.
// Larger Priority values appear first; equal priorities retain catalog order.
type Definition struct {
	ID       string `json:"id"`
	Category string `json:"category"`
	Title    string `json:"title"`
	Enabled  bool   `json:"enabled"`
	Priority int    `json:"priority"`
}

// Preference overrides only the fields supplied by the caller.
type Preference struct {
	Enabled  *bool `json:"enabled,omitempty"`
	Priority *int  `json:"priority,omitempty"`
}

// DefaultCatalog returns a fresh copy of the default built-in definitions.
// Optional activities are disabled by default.
func DefaultCatalog() []Definition {
	return []Definition{
		{"monitoring.issues", "monitoring", "Services or hosts down", true, 100},
		{"weather.warnings", "weather", "Severe weather or frost", true, 95},
		{"notifications.high-priority", "notifications", "High-priority notifications", true, 90},
		{"integrations.connection-failures", "system", "Disconnected integrations", true, 80},
		{"jobs.issues", "system", "Backup and sync jobs", true, 75},
		{"news.feed-failures", "news", "Failed RSS feeds", true, 70},
		{"integrations.updates", "system", "Integration updates available", true, 60},
		{"weather.precipitation", "weather", "Precipitation expected soon", true, 55},
		{"calendar.upcoming", "calendar", "Upcoming and ongoing events", true, 50},
		{"notifications.unread", "notifications", "Unread notifications", true, 40},
		{"dashwise.update", "system", "Dashwise update available", false, 30},
		{"sun.events", "weather", "Sunrise and sunset", false, 10},
	}
}

// ApplyPreferences returns a sorted copy, including disabled definitions so
// settings UIs can still show them. Unknown preference IDs are ignored.
func ApplyPreferences(catalog []Definition, preferences map[string]Preference) []Definition {
	result := append([]Definition(nil), catalog...)
	for i := range result {
		p, ok := preferences[result[i].ID]
		if !ok {
			continue
		}
		if p.Enabled != nil {
			result[i].Enabled = *p.Enabled
		}
		if p.Priority != nil {
			result[i].Priority = *p.Priority
		}
	}
	sort.SliceStable(result, func(i, j int) bool { return result[i].Priority > result[j].Priority })
	return result
}
