package news

import "testing"

func TestCleanTextRemovesScriptAndStyleContent(t *testing.T) {
	input := `<p>News</p><script>alert("hidden")</script><style>.hidden { display: none }</style><b>today</b>`
	if got, want := cleanText(input), "News today"; got != want {
		t.Fatalf("cleanText() = %q, want %q", got, want)
	}
}
