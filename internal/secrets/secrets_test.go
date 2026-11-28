package secrets

import (
	"os"
	"path/filepath"
	"testing"
)

func TestValidateAndMatching(t *testing.T) {
	valid := Secret{Name: "API_TOKEN", Kind: KindEnv, Value: "supersecret123", Hosts: []string{"API.Example.com", "*.svc.example.com"}}
	if err := valid.Validate(); err != nil {
		t.Fatalf("valid secret failed validation: %v", err)
	}
	if !valid.MatchHost("api.example.com.") || !valid.MatchHost("v1.svc.example.com") {
		t.Fatal("expected host and wildcard subdomain match")
	}
	if valid.MatchHost("svc.example.com") {
		t.Fatal("wildcard *.svc.example.com must not match bare svc.example.com")
	}

	badCases := []Secret{
		{Name: "123BAD", Value: "supersecret123", Hosts: []string{"api.example.com"}},
		{Name: "SHORT", Value: "123", Hosts: []string{"api.example.com"}},
		{Name: "MULTILINE", Value: "line1\nline2", Hosts: []string{"api.example.com"}},
		{Name: "NO_HOSTS", Value: "supersecret123"},
		{Name: "BAD_WILD_EMPTY", Value: "supersecret123", Hosts: []string{"*."}},
		{Name: "BAD_WILD_DOTS", Value: "supersecret123", Hosts: []string{"*..com"}},
		{Name: "BAD_WILD_MID", Value: "supersecret123", Hosts: []string{"api.*.com"}},
		{Name: "GIT_NO_REPO", Kind: KindGit, Value: "supersecret123"},
	}
	for _, tc := range badCases {
		if err := tc.Validate(); err == nil {
			t.Fatalf("expected validation error for %+v", tc)
		}
	}

	gitSec := Secret{Name: "GH", Kind: KindGit, Value: "ghp_1234567890", Repos: []string{"codewithevilxd/*"}, PushBranches: []string{"sbx/*"}}
	if err := gitSec.Validate(); err != nil {
		t.Fatalf("git secret validate: %v", err)
	}
	if !gitSec.MatchHost("github.com") || !gitSec.MatchRepo("codewithevilxd/kagex.git") || !gitSec.MatchPushBranch("sbx/fix-1") || gitSec.MatchPushBranch("main") {
		t.Fatalf("git secret matching failed: %+v", gitSec)
	}
}

func TestStorePersistenceAndPlaceholders(t *testing.T) {
	path := filepath.Join(t.TempDir(), "nested", "secrets.json")
	st, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	if err := st.Put(Secret{Name: "NPM_TOKEN", Value: "npm_secret_value_99", Hosts: []string{"registry.npmjs.org"}}); err != nil {
		t.Fatal(err)
	}
	list := st.List()
	if len(list) != 1 || list[0].Name != "NPM_TOKEN" || list[0].Preview == "npm_secret_value_99" {
		t.Fatalf("unexpected public list: %+v", list)
	}
	reloaded, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	got, ok := reloaded.Get("NPM_TOKEN")
	if !ok || got.Value != "npm_secret_value_99" {
		t.Fatalf("reloaded secret mismatch: ok=%v got=%+v", ok, got)
	}
	if err := reloaded.Delete("NPM_TOKEN"); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(path); err != nil {
		t.Fatal(err)
	}
	ph := Placeholder("NPM_TOKEN")
	if !IsPlaceholder(ph) || IsPlaceholder("normal-value") {
		t.Fatalf("placeholder check failed for %q", ph)
	}
}
