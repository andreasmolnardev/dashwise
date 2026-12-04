// Package sdkregistry provides discovery and integrity-checked package downloads.
package sdkregistry

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"strings"
)

const maxDownload = 32 << 20

var safeName = regexp.MustCompile(`^[A-Za-z0-9][A-Za-z0-9._-]*$`)

type Registry struct {
	ID       string `json:"id"`
	URL      string `json:"url"`
	Official bool   `json:"official"`
}
type Catalog struct {
	Integrations []Integration `json:"integrations"`
}
type Integration struct {
	ID          string    `json:"id"`
	Name        string    `json:"name"`
	Description string    `json:"description,omitempty"`
	Versions    []Version `json:"versions"`
}
type Version struct {
	Version        string `json:"version"`
	Channel        string `json:"channel"`
	ManifestURL    string `json:"manifestUrl"`
	ManifestSHA256 string `json:"manifestSha256"`
	BundleURL      string `json:"bundleUrl"`
	BundleSHA256   string `json:"bundleSha256"`
	Dashwise       string `json:"dashwise"`
	SDK            string `json:"sdk"`
}
type Manifest struct {
	ID          string   `json:"id"`
	Version     string   `json:"version"`
	Permissions []string `json:"permissions"`
	Dashwise    string   `json:"dashwise"`
	SDK         string   `json:"sdk"`
}

// ParseCatalog rejects ambiguous IDs and incomplete releases, and defaults channels to stable.
func ParseCatalog(data []byte) (Catalog, error) {
	var c Catalog
	if err := json.Unmarshal(data, &c); err != nil {
		return c, err
	}
	seen := map[string]bool{}
	for i := range c.Integrations {
		item := &c.Integrations[i]
		if !validName(item.ID) || seen[item.ID] {
			return c, fmt.Errorf("invalid or duplicate integration ID %q", item.ID)
		}
		seen[item.ID] = true
		versions := map[string]bool{}
		for j := range item.Versions {
			v := &item.Versions[j]
			if !validName(v.Version) || versions[v.Version] {
				return c, fmt.Errorf("invalid or duplicate version %q", v.Version)
			}
			versions[v.Version] = true
			if v.Channel == "" {
				v.Channel = "stable"
			}
			if v.Dashwise == "" || v.SDK == "" || !validURL(v.ManifestURL) || !validURL(v.BundleURL) || !validHash(v.ManifestSHA256) || !validHash(v.BundleSHA256) {
				return c, fmt.Errorf("incomplete release %s/%s", item.ID, v.Version)
			}
		}
	}
	return c, nil
}
func validName(s string) bool { return safeName.MatchString(s) && s != "." && s != ".." }
func validURL(s string) bool {
	u, e := url.Parse(s)
	return e == nil && (u.Scheme == "https" || u.Scheme == "http") && u.Host != "" && u.User == nil
}
func validHash(s string) bool { b, e := hex.DecodeString(s); return e == nil && len(b) == sha256.Size }

// VerifySHA256 verifies the exact bytes against a hexadecimal SHA-256 digest.
func VerifySHA256(data []byte, expected string) error {
	if !validHash(expected) {
		return errors.New("invalid SHA-256 digest")
	}
	h := sha256.Sum256(data)
	if !strings.EqualFold(hex.EncodeToString(h[:]), expected) {
		return errors.New("SHA-256 mismatch")
	}
	return nil
}

type Client struct {
	HTTP    *http.Client
	DataDir string
}

func NewClient(dataDir string, client *http.Client) *Client {
	if client == nil {
		client = http.DefaultClient
	}
	return &Client{HTTP: client, DataDir: dataDir}
}
func (c *Client) fetch(ctx context.Context, address string) ([]byte, error) {
	if !validURL(address) {
		return nil, errors.New("invalid URL")
	}
	req, e := http.NewRequestWithContext(ctx, http.MethodGet, address, nil)
	if e != nil {
		return nil, e
	}
	resp, e := c.HTTP.Do(req)
	if e != nil {
		return nil, e
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("HTTP status %d", resp.StatusCode)
	}
	b, e := io.ReadAll(io.LimitReader(resp.Body, maxDownload+1))
	if e == nil && len(b) > maxDownload {
		return nil, errors.New("download too large")
	}
	return b, e
}
func (c *Client) FetchCatalog(ctx context.Context, registry Registry) (Catalog, error) {
	if !validName(registry.ID) {
		return Catalog{}, errors.New("invalid registry ID")
	}
	b, e := c.fetch(ctx, registry.URL)
	if e != nil {
		return Catalog{}, e
	}
	return ParseCatalog(b)
}

// Download verifies both files and the manifest identity before publishing a cache directory.
func (c *Client) Download(ctx context.Context, registryID, integrationID string, release Version) (string, Manifest, error) {
	var m Manifest
	if !validName(registryID) || !validName(integrationID) || !validName(release.Version) {
		return "", m, errors.New("invalid cache path")
	}
	manifest, e := c.fetch(ctx, release.ManifestURL)
	if e != nil {
		return "", m, e
	}
	if e = VerifySHA256(manifest, release.ManifestSHA256); e != nil {
		return "", m, e
	}
	if e = json.Unmarshal(manifest, &m); e != nil {
		return "", m, e
	}
	if m.ID != integrationID || m.Version != release.Version || m.Dashwise == "" || m.SDK == "" || m.Dashwise != release.Dashwise || m.SDK != release.SDK {
		return "", m, errors.New("manifest identity or compatibility mismatch")
	}
	bundle, e := c.fetch(ctx, release.BundleURL)
	if e != nil {
		return "", m, e
	}
	if e = VerifySHA256(bundle, release.BundleSHA256); e != nil {
		return "", m, e
	}
	parent := filepath.Join(c.DataDir, "integrations", registryID, integrationID)
	if e = os.MkdirAll(parent, 0700); e != nil {
		return "", m, e
	}
	dir, e := os.MkdirTemp(parent, ".download-")
	if e != nil {
		return "", m, e
	}
	defer os.RemoveAll(dir)
	if e = os.WriteFile(filepath.Join(dir, "manifest.json"), manifest, 0600); e != nil {
		return "", m, e
	}
	if e = os.WriteFile(filepath.Join(dir, "bundle.cjs"), bundle, 0600); e != nil {
		return "", m, e
	}
	target := filepath.Join(parent, release.Version)
	if e = os.Rename(dir, target); e != nil {
		return "", m, e
	}
	return target, m, nil
}
