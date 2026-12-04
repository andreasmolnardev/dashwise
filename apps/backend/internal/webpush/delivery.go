package webpush

import (
	"bytes"
	"context"
	"crypto/aes"
	"crypto/cipher"
	"crypto/ecdh"
	"crypto/ecdsa"
	"crypto/rand"
	"crypto/sha256"
	"encoding/binary"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"time"

	"golang.org/x/crypto/hkdf"
)

type Notification struct {
	Title string `json:"title"`
	Body  string `json:"body"`
	Icon  string `json:"icon,omitempty"`
	URL   string `json:"url,omitempty"`
}

// ActiveSession reports whether the owner has a foreground websocket session.
type ActiveSession func(owner string) bool
type Sender struct {
	Store         *Store
	Client        *http.Client
	Subject       string
	ActiveSession ActiveSession
}

func NewSender(store *Store, subject string, active ActiveSession) *Sender {
	return &Sender{Store: store, Subject: subject, ActiveSession: active, Client: &http.Client{Timeout: 10 * time.Second}}
}
func (s *Sender) Send(ctx context.Context, owner string, n Notification) error {
	if s.Store == nil {
		return errors.New("webpush sender requires a store")
	}
	if s.ActiveSession != nil && s.ActiveSession(owner) {
		return nil
	}
	subs, err := s.Store.List(ctx, owner)
	if err != nil {
		return err
	}
	payload, err := json.Marshal(n)
	if err != nil {
		return err
	}
	var errs []error
	for _, sub := range subs {
		if !sub.Enabled {
			continue
		}
		if err = s.send(ctx, sub, payload); err != nil {
			errs = append(errs, err)
		}
	}
	return errors.Join(errs...)
}
func (s *Sender) send(ctx context.Context, sub Subscription, payload []byte) error {
	u, err := url.Parse(sub.Endpoint)
	if err != nil {
		return err
	}
	audience := u.Scheme + "://" + u.Host
	token, err := s.Store.jwt(audience, s.Subject)
	if err != nil {
		return err
	}
	body, err := encrypt(sub, payload)
	if err != nil {
		return err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, sub.Endpoint, bytes.NewReader(body))
	if err != nil {
		return err
	}
	req.Header.Set("Authorization", "vapid t="+token+", k="+s.Store.PublicKey())
	req.Header.Set("Content-Encoding", "aes128gcm")
	req.Header.Set("Content-Type", "application/octet-stream")
	req.Header.Set("TTL", "86400")
	client := s.Client
	if client == nil {
		client = &http.Client{Timeout: 10 * time.Second}
	}
	resp, err := client.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode == 404 || resp.StatusCode == 410 { // Restrict deletion to the exact subscription even if it was replaced during delivery.
		_, err = s.Store.db.ExecContext(ctx, `DELETE FROM webpush_subscriptions WHERE id=? AND endpoint=? AND p256dh=? AND auth=?`, sub.ID, sub.Endpoint, sub.P256DH, sub.Auth)
		return err
	}
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return fmt.Errorf("push service returned %s", resp.Status)
	}
	return nil
}
func (s *Store) jwt(audience, subject string) (string, error) {
	if subject == "" {
		return "", errors.New("VAPID subject required")
	}
	head := b64.EncodeToString([]byte(`{"typ":"JWT","alg":"ES256"}`))
	claims, _ := json.Marshal(map[string]any{"aud": audience, "exp": time.Now().Add(12 * time.Hour).Unix(), "sub": subject})
	input := head + "." + b64.EncodeToString(claims)
	hash := sha256.Sum256([]byte(input))
	r, ss, err := ecdsa.Sign(rand.Reader, s.key, hash[:])
	if err != nil {
		return "", err
	}
	sig := make([]byte, 64)
	r.FillBytes(sig[:32])
	ss.FillBytes(sig[32:])
	return input + "." + b64.EncodeToString(sig), nil
}
func derive(secret, salt, info []byte, n int) ([]byte, error) {
	out := make([]byte, n)
	_, err := io.ReadFull(hkdf.New(sha256.New, secret, salt, info), out)
	return out, err
}
func encrypt(sub Subscription, payload []byte) ([]byte, error) {
	if len(payload) > 3993 {
		return nil, errors.New("push payload too large")
	}
	receiver, err := b64.DecodeString(sub.P256DH)
	if err != nil {
		return nil, err
	}
	auth, err := b64.DecodeString(sub.Auth)
	if err != nil {
		return nil, err
	}
	pub, err := ecdh.P256().NewPublicKey(receiver)
	if err != nil {
		return nil, err
	}
	key, err := ecdh.P256().GenerateKey(rand.Reader)
	if err != nil {
		return nil, err
	}
	shared, err := key.ECDH(pub)
	if err != nil {
		return nil, err
	}
	sender := key.PublicKey().Bytes()
	info := append([]byte("WebPush: info\x00"), receiver...)
	info = append(info, sender...)
	ikm, err := derive(shared, auth, info, 32)
	if err != nil {
		return nil, err
	}
	salt := make([]byte, 16)
	if _, err = rand.Read(salt); err != nil {
		return nil, err
	}
	cek, err := derive(ikm, salt, []byte("Content-Encoding: aes128gcm\x00"), 16)
	if err != nil {
		return nil, err
	}
	nonce, err := derive(ikm, salt, []byte("Content-Encoding: nonce\x00"), 12)
	if err != nil {
		return nil, err
	}
	block, err := aes.NewCipher(cek)
	if err != nil {
		return nil, err
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return nil, err
	}
	out := append([]byte{}, salt...)
	rs := make([]byte, 4)
	binary.BigEndian.PutUint32(rs, 4096)
	out = append(out, rs...)
	out = append(out, byte(len(sender)))
	out = append(out, sender...)
	plain := append(append([]byte{}, payload...), 2)
	return gcm.Seal(out, nonce, plain, nil), nil
}
