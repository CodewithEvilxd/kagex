//go:build windows

package winwsl

import "testing"

func TestParseAndPickDistro(t *testing.T) {
	raw := "  NAME              STATE           VERSION\r\n" +
		"* Ubuntu-24.04      Running         2\r\n" +
		"  docker-desktop    Stopped         2\r\n" +
		"  LegacyDistro      Stopped         1\r\n"
	list := ParseDistroList(raw)
	if len(list) != 3 {
		t.Fatalf("got %d distros, want 3: %+v", len(list), list)
	}
	if !list[0].Default || list[0].Name != "Ubuntu-24.04" || list[0].Version != 2 {
		t.Fatalf("bad first distro: %+v", list[0])
	}
	picked, err := PickDistro(list, "")
	if err != nil || picked != "Ubuntu-24.04" {
		t.Fatalf("PickDistro() = %q, %v", picked, err)
	}
	if _, err := PickDistro(list, "LegacyDistro"); err == nil {
		t.Fatal("expected error for WSL v1 distro")
	}

	// Only non-default running Ubuntu available (docker-desktop skipped).
	list2 := ParseDistroList("  NAME STATE VERSION\n* docker-desktop Running 2\n  Debian Stopped 2\n")
	picked2, err := PickDistro(list2, "")
	if err != nil || picked2 != "Debian" {
		t.Fatalf("PickDistro fallback = %q, %v", picked2, err)
	}
}

func TestTranslateDrivePathAndShQuote(t *testing.T) {
	got, ok := TranslateDrivePath(`D:\tryboxi-main\my app`, "/mnt/")
	if !ok || got != "/mnt/d/tryboxi-main/my app" {
		t.Fatalf("TranslateDrivePath = %q, %v", got, ok)
	}
	got2, ok := TranslateDrivePath(`C:\`, "/win/")
	if !ok || got2 != "/win/c" {
		t.Fatalf("TranslateDrivePath root = %q, %v", got2, ok)
	}
	q := ShQuote("a'b; rm -rf /")
	if q != `'a'\''b; rm -rf /'` {
		t.Fatalf("ShQuote = %q", q)
	}
}

func TestDecodeWSLOutputUTF16LE(t *testing.T) {
	utf16BOM := []byte{0xFF, 0xFE, 'U', 0, 'b', 0, 'u', 0, 'n', 0, 't', 0, 'u', 0}
	if got := DecodeWSLOutput(utf16BOM); got != "Ubuntu" {
		t.Fatalf("DecodeWSLOutput = %q", got)
	}
}
