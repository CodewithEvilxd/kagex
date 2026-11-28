package ids

import (
	"testing"
)

func TestNewAndHas(t *testing.T) {
	seen := make(map[string]bool, 100)
	prev := ""
	for i := 0; i < 100; i++ {
		id := New(Sandbox)
		if !Has(id, Sandbox) {
			t.Fatalf("Has(%q, %q) = false", id, Sandbox)
		}
		if seen[id] {
			t.Fatalf("duplicate id generated: %q", id)
		}
		seen[id] = true
		if prev != "" && id <= prev {
			t.Fatalf("expected monotonic ordering: %q <= %q", id, prev)
		}
		prev = id
	}

	if Has(Sandbox, Sandbox) {
		t.Fatal("prefix alone must not satisfy Has")
	}
	if Has("", Execution) {
		t.Fatal("empty id must not satisfy Has")
	}
	if !Has(New(Execution), Execution) {
		t.Fatal("execution prefix check failed")
	}
}
