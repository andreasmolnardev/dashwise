package sdkregistry

import (
	"crypto/sha256"
	"encoding/hex"
	"testing"
)

func TestVerifySHA256(t *testing.T) {
	h := sha256.Sum256([]byte("bundle"))
	if VerifySHA256([]byte("bundle"), hex.EncodeToString(h[:])) != nil {
		t.Fatal("valid digest rejected")
	}
	if VerifySHA256([]byte("changed"), hex.EncodeToString(h[:])) == nil {
		t.Fatal("mismatch accepted")
	}
}
func TestParseCatalog(t *testing.T) {
	data := `{"integrations":[{"id":"example","versions":[{"version":"1.0.0","manifestUrl":"https://example.com/m","bundleUrl":"https://example.com/b","manifestSha256":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","bundleSha256":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","dashwise":"*","sdk":"*"}]}]}`
	c, e := ParseCatalog([]byte(data))
	if e != nil || c.Integrations[0].Versions[0].Channel != "stable" {
		t.Fatalf("%+v %v", c, e)
	}
	if _, e = ParseCatalog([]byte(`{"integrations":[{"id":"../bad"}]}`)); e == nil {
		t.Fatal("unsafe ID accepted")
	}
}
