package auth

import (
	"errors"
	"net/http"
	"strings"
)

var ErrInsufficientTokenScope = errors.New("API credential lacks scope")

// ValidateAPICredentialScopes rejects empty, unknown, and duplicate scope selections.
func ValidateAPICredentialScopes(scopes []string) error {
	if len(scopes) == 0 {
		return ErrInvalidInput
	}
	seen := make(map[string]bool, len(scopes))
	for _, scope := range scopes {
		switch scope {
		case APICredentialResourceReadScope, APICredentialResourceWriteScope, APICredentialActivitiesWriteScope, APICredentialMCPScope, APICredentialRSSReadScope:
		default:
			return ErrInvalidInput
		}
		if seen[scope] {
			return ErrInvalidInput
		}
		seen[scope] = true
	}
	return nil
}

// HasScope reports whether a credential explicitly grants the given scope.
func (p APICredentialPrincipal) HasScope(scope string) bool {
	for _, granted := range p.Scopes {
		if granted == scope {
			return true
		}
	}
	return false
}

// RequireTokenScope authenticates a bearer API credential and checks its scope.
// It returns the owner-bearing principal for downstream authorization. Session
// tokens are deliberately not accepted; callers may provide their own session path.
func (s *Store) RequireTokenScope(r *http.Request, scope string) (APICredentialPrincipal, error) {
	value := strings.TrimSpace(r.Header.Get("Authorization"))
	if len(value) < 7 || !strings.EqualFold(value[:7], "Bearer ") {
		return APICredentialPrincipal{}, ErrInvalidAPICredential
	}
	principal, err := s.ValidateAPICredential(r.Context(), strings.TrimSpace(value[7:]))
	if err != nil {
		return APICredentialPrincipal{}, err
	}
	if !principal.HasScope(scope) {
		return APICredentialPrincipal{}, ErrInsufficientTokenScope
	}
	return principal, nil
}
