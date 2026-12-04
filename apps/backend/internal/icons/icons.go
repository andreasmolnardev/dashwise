// Package icons discovers and caches remote icons.
package icons

import (
	"context"
	"crypto/sha256"
	"crypto/tls"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"html"
	"io"
	"mime"
	"net"
	"net/http"
	"net/netip"
	"net/url"
	"os"
	"path"
	"path/filepath"
	"regexp"
	"strings"
	"time"
)

const maxBody = 4 << 20

var ErrBlocked = errors.New("URL targets a blocked address")

type Options struct{ AllowSelfSignedTLS bool }
type Service struct {
	dir    string
	client *http.Client
}
type Result struct {
	SourceURL   string `json:"sourceUrl"`
	IconURL     string `json:"iconUrl"`
	ContentType string `json:"contentType"`
	Key         string `json:"key"`
	CachedURL   string `json:"cachedUrl"`
}

// NewService stores content-addressed icons beneath dataDir/icons-cache.
func NewService(dataDir string, options Options) *Service {
	dialer := &net.Dialer{Timeout: 5 * time.Second}
	tr := &http.Transport{Proxy: nil, TLSClientConfig: &tls.Config{InsecureSkipVerify: options.AllowSelfSignedTLS}, DialContext: func(ctx context.Context, network, address string) (net.Conn, error) {
		host, port, err := net.SplitHostPort(address)
		if err != nil {
			return nil, err
		}
		if blockedHost(host) {
			return nil, ErrBlocked
		}
		ips, err := net.DefaultResolver.LookupNetIP(ctx, "ip", host)
		if err != nil {
			return nil, err
		}
		if len(ips) == 0 {
			return nil, errors.New("host has no addresses")
		}
		for _, ip := range ips {
			if blockedIP(ip) {
				return nil, ErrBlocked
			}
		}
		var last error
		for _, ip := range ips {
			var c net.Conn
			c, last = dialer.DialContext(ctx, network, net.JoinHostPort(ip.String(), port))
			if last == nil {
				return c, nil
			}
		}
		return nil, last
	}}
	return &Service{dir: filepath.Join(dataDir, "icons-cache"), client: &http.Client{Transport: tr, Timeout: 15 * time.Second, CheckRedirect: func(req *http.Request, via []*http.Request) error {
		if len(via) >= 5 {
			return errors.New("too many redirects")
		}
		return validateURL(req.URL)
	}}}
}
func blockedHost(host string) bool {
	h := strings.TrimSuffix(strings.ToLower(host), ".")
	return h == "metadata.google.internal" || strings.HasSuffix(h, ".metadata.google.internal")
}
func blockedIP(ip netip.Addr) bool {
	ip = ip.Unmap()
	if !ip.IsValid() || ip.IsLoopback() || ip.IsUnspecified() || ip.IsLinkLocalUnicast() || ip.IsLinkLocalMulticast() || ip.IsMulticast() {
		return true
	}
	if ip.Is4() {
		for _, cidr := range []string{"100.64.0.0/10", "192.0.0.0/24", "198.18.0.0/15", "224.0.0.0/4", "240.0.0.0/4"} {
			if netip.MustParsePrefix(cidr).Contains(ip) {
				return true
			}
		}
	}
	if ip.Is6() && ip.IsPrivate() {
		return true
	}
	return false
}
func validateURL(u *url.URL) error {
	if u == nil || (u.Scheme != "http" && u.Scheme != "https") || u.Hostname() == "" || u.User != nil {
		return errors.New("invalid HTTP URL")
	}
	if blockedHost(u.Hostname()) {
		return ErrBlocked
	}
	if ip, err := netip.ParseAddr(u.Hostname()); err == nil && blockedIP(ip) {
		return ErrBlocked
	}
	return nil
}
func (s *Service) get(ctx context.Context, u *url.URL) ([]byte, string, *url.URL, error) {
	if err := validateURL(u); err != nil {
		return nil, "", nil, err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, u.String(), nil)
	if err != nil {
		return nil, "", nil, err
	}
	resp, err := s.client.Do(req)
	if err != nil {
		return nil, "", nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return nil, "", nil, fmt.Errorf("upstream HTTP %d", resp.StatusCode)
	}
	b, err := io.ReadAll(io.LimitReader(resp.Body, maxBody+1))
	if err != nil {
		return nil, "", nil, err
	}
	if len(b) > maxBody {
		return nil, "", nil, errors.New("upstream response too large")
	}
	typ, _, _ := mime.ParseMediaType(resp.Header.Get("Content-Type"))
	return b, strings.ToLower(typ), resp.Request.URL, nil
}

var linkTag = regexp.MustCompile(`(?is)<link\b[^>]*>`)
var attr = regexp.MustCompile(`(?is)([a-z][a-z0-9_:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))`)

func links(data []byte) (icons, manifests []string) {
	for _, tag := range linkTag.FindAllString(string(data), -1) {
		a := map[string]string{}
		for _, m := range attr.FindAllStringSubmatch(tag, -1) {
			v := m[2]
			if v == "" {
				v = m[3]
			}
			if v == "" {
				v = m[4]
			}
			a[strings.ToLower(m[1])] = html.UnescapeString(v)
		}
		rel := strings.Fields(strings.ToLower(a["rel"]))
		for _, r := range rel {
			if r == "icon" || r == "apple-touch-icon" || r == "apple-touch-icon-precomposed" {
				icons = append(icons, a["href"])
				break
			}
			if r == "manifest" {
				manifests = append(manifests, a["href"])
				break
			}
		}
	}
	return
}
func resolve(base *url.URL, ref string) *url.URL {
	u, err := url.Parse(strings.TrimSpace(ref))
	if err != nil || ref == "" {
		return nil
	}
	return base.ResolveReference(u)
}
func imageType(typ string, u *url.URL, b []byte) string {
	if strings.HasPrefix(typ, "image/") {
		return typ
	}
	detected := http.DetectContentType(b)
	if strings.HasPrefix(detected, "image/") {
		return detected
	} // ICO is not recognized by every Go version.
	if len(b) >= 4 && b[0] == 0 && b[1] == 0 && b[2] == 1 && b[3] == 0 {
		return "image/x-icon"
	}
	if typ == "" || typ == "application/octet-stream" {
		extType := mime.TypeByExtension(strings.ToLower(path.Ext(u.Path)))
		extType, _, _ = mime.ParseMediaType(extType)
		if strings.HasPrefix(extType, "image/") {
			return extType
		}
	}
	return ""
}
func (s *Service) save(source string, icon *url.URL, typ string, data []byte) (Result, error) {
	sum := sha256.Sum256(append(append([]byte(typ), 0), data...))
	key := hex.EncodeToString(sum[:])
	if err := os.MkdirAll(s.dir, 0755); err != nil {
		return Result{}, err
	} // Metadata and content are stored together to avoid partially published entries.
	blob, err := json.Marshal(struct {
		ContentType string `json:"contentType"`
		Data        []byte `json:"data"`
	}{typ, data})
	if err != nil {
		return Result{}, err
	}
	f, err := os.CreateTemp(s.dir, ".icon-")
	if err != nil {
		return Result{}, err
	}
	name := f.Name()
	defer os.Remove(name)
	if _, err = f.Write(blob); err != nil {
		f.Close()
		return Result{}, err
	}
	if err = f.Close(); err != nil {
		return Result{}, err
	}
	if err = os.Rename(name, filepath.Join(s.dir, key)); err != nil {
		return Result{}, err
	}
	return Result{source, icon.String(), typ, key, "/api/v1/icons/cache/" + key}, nil
}

// Read returns a cached icon and its original content type.
func (s *Service) Read(key string) ([]byte, string, error) {
	if len(key) != 64 {
		return nil, "", os.ErrNotExist
	}
	if _, err := hex.DecodeString(key); err != nil || strings.ToLower(key) != key {
		return nil, "", os.ErrNotExist
	}
	b, err := os.ReadFile(filepath.Join(s.dir, key))
	if err != nil {
		return nil, "", err
	}
	var entry struct {
		ContentType string `json:"contentType"`
		Data        []byte `json:"data"`
	}
	if err = json.Unmarshal(b, &entry); err != nil {
		return nil, "", err
	}
	return entry.Data, entry.ContentType, nil
}

// Discover resolves a site or image URL and caches the first usable icon.
func (s *Service) Discover(ctx context.Context, raw string) (Result, error) {
	u, err := url.Parse(strings.TrimSpace(raw))
	if err != nil {
		return Result{}, err
	}
	b, typ, base, err := s.get(ctx, u)
	if err != nil {
		return Result{}, err
	}
	if image := imageType(typ, base, b); image != "" {
		return s.save(raw, base, image, b)
	}
	candidates, manifests := links(b)
	for _, ref := range manifests {
		m := resolve(base, ref)
		if m == nil {
			continue
		}
		data, _, manifestURL, e := s.get(ctx, m)
		if e != nil {
			continue
		}
		var doc struct {
			Icons []struct {
				Src string `json:"src"`
			} `json:"icons"`
		}
		if json.Unmarshal(data, &doc) == nil {
			for _, i := range doc.Icons {
				if v := resolve(manifestURL, i.Src); v != nil {
					candidates = append(candidates, v.String())
				}
			}
		}
	}
	fallback := *base
	fallback.Path = "/favicon.ico"
	fallback.RawPath = ""
	fallback.RawQuery = ""
	fallback.Fragment = ""
	candidates = append(candidates, fallback.String())
	for _, ref := range candidates {
		icon := resolve(base, ref)
		if icon == nil {
			continue
		}
		data, t, final, e := s.get(ctx, icon)
		if e != nil {
			continue
		}
		if it := imageType(t, final, data); it != "" {
			return s.save(raw, final, it, data)
		}
	}
	return Result{}, errors.New("no usable icon found")
}
