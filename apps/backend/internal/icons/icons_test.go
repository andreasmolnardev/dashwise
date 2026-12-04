package icons

import (
	"context"
	"net/http"
	"net/http/httptest"
	"net/url"
	"path/filepath"
	"strings"
	"testing"
)

var png = []byte("\x89PNG\r\n\x1a\nexample")

type roundTripFunc func(*http.Request) (*http.Response, error)

func (f roundTripFunc) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }
func TestDiscoverAndCache(t *testing.T) {
	for _, tc := range []struct {
		name, html, icon string
		direct           bool
	}{
		{"icon", `<link rel="shortcut icon" href="/icon.png">`, "/icon.png", false},
		{"apple", `<link rel="apple-touch-icon" href="/apple.png">`, "/apple.png", false},
		{"manifest", `<link rel="manifest" href="/app/manifest.json">`, "/app/icon.png", false},
		{"fallback", `<html></html>`, "/favicon.ico", false},
		{"direct", "", "/direct", true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			hits := 0
			server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				hits++
				switch r.URL.Path {
				case "/":
					w.Header().Set("Content-Type", "text/html")
					_, _ = w.Write([]byte(tc.html))
				case "/app/manifest.json":
					_, _ = w.Write([]byte(`{"icons":[{"src":"icon.png"}]}`))
				default:
					if r.URL.Path == tc.icon {
						w.Header().Set("Content-Type", "image/png")
						_, _ = w.Write(png)
						return
					}
					http.NotFound(w, r)
				}
			}))
			defer server.Close()
			s := NewService(t.TempDir(), Options{})
			target, _ := url.Parse(server.URL)
			s.client = server.Client()
			s.client.Transport = roundTripFunc(func(r *http.Request) (*http.Response, error) {
				clone := r.Clone(r.Context())
				u := *r.URL
				u.Host = target.Host
				clone.URL = &u
				resp, err := http.DefaultTransport.RoundTrip(clone)
				if resp != nil {
					resp.Request = r
				}
				return resp, err
			})
			raw := "http://example.com"
			if tc.direct {
				raw += tc.icon
			}
			result, err := s.Discover(context.Background(), raw)
			if err != nil {
				t.Fatal(err)
			}
			if !strings.HasSuffix(result.IconURL, tc.icon) {
				t.Fatalf("icon URL %q", result.IconURL)
			}
			before := hits
			got, typ, err := s.Read(result.Key)
			if err != nil || string(got) != string(png) || typ != "image/png" {
				t.Fatalf("cache: %q %q %v", got, typ, err)
			}
			if before != hits {
				t.Fatal("cache read made network request")
			}
			s2 := NewService(filepath.Dir(s.dir), Options{})
			if _, _, err = s2.Read(result.Key); err != nil {
				t.Fatal(err)
			}
		})
	}
}
func TestBlockedTargets(t *testing.T) {
	s := NewService(t.TempDir(), Options{})
	for _, raw := range []string{"http://169.254.169.254/", "http://169.254.1.2/", "http://[fd00:ec2::254]/", "http://metadata.google.internal/", "file:///etc/passwd", "http://127.0.0.1/"} {
		t.Run(raw, func(t *testing.T) {
			_, err := s.Discover(context.Background(), raw)
			if err == nil {
				t.Fatal("expected rejection")
			}
		})
	}
	for _, raw := range []string{"http://10.1.2.3", "http://172.16.1.2", "http://192.168.1.2"} {
		u, _ := url.Parse(raw)
		if err := validateURL(u); err != nil {
			t.Fatal(err)
		}
	}
}
