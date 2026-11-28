//go:build windows

package winwsl

import (
	"bytes"
	"context"
	"encoding/binary"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"unicode/utf16"

	"golang.org/x/sys/windows/registry"
)

const (
	// DefaultTCPAddr is outside AnyDesk (7070) and Hyper-V/WinNAT ephemeral exclusion ranges (49152+).
	DefaultTCPAddr     = "127.0.0.1:17070"
	DefaultTCPEndpoint = "http://" + DefaultTCPAddr
)

var validDistro = regexp.MustCompile(`^[A-Za-z0-9._-]+$`)

// Distro describes an installed WSL distribution parsed from `wsl.exe -l -v`.
type Distro struct {
	Name    string
	State   string
	Version int
	Default bool
}

// Info describes WSL2 availability and the chosen Linux distro for sandboxd.
type Info struct {
	WSLPath        string
	Distro         string
	AllDistros     []Distro
	Arch           string // amd64 | arm64
	KernelRelease  string
	HasSystemd     bool
	HasKVM         bool
	KVMWritable    bool
	HasTun         bool
	HasVsock       bool
	HasFirecracker bool
	HasNFT         bool
	HasIP          bool
	HasSandboxd    bool
	DataRoot       string
	FreeDiskGB     float64
	SandboxdSocket string
}

// DecodeWSLOutput decodes Windows UTF-16LE (common from wsl.exe) or UTF-8 output.
func DecodeWSLOutput(b []byte) string {
	b = bytes.TrimPrefix(b, []byte{0xFF, 0xFE})
	b = bytes.TrimPrefix(b, []byte{0xEF, 0xBB, 0xBF})
	// Heuristic: UTF-16LE ASCII text has null high bytes on odd indices.
	if len(b) >= 2 && len(b)%2 == 0 {
		zeros := 0
		sample := min(len(b), 64)
		for i := 1; i < sample; i += 2 {
			if b[i] == 0 {
				zeros++
			}
		}
		if zeros >= sample/4 {
			u16 := make([]uint16, len(b)/2)
			for i := range u16 {
				u16[i] = binary.LittleEndian.Uint16(b[i*2 : i*2+2])
			}
			return strings.TrimRight(string(utf16.Decode(u16)), "\x00")
		}
	}
	return string(b)
}

// ParseDistroList parses `wsl.exe -l -v` output across localized spacing variants.
func ParseDistroList(raw string) []Distro {
	var out []Distro
	for i, line := range strings.Split(strings.ReplaceAll(raw, "\r\n", "\n"), "\n") {
		line = strings.TrimSpace(strings.ReplaceAll(line, "\x00", ""))
		if line == "" {
			continue
		}
		def := false
		if strings.HasPrefix(line, "*") {
			def = true
			line = strings.TrimSpace(strings.TrimPrefix(line, "*"))
		}
		fields := strings.Fields(line)
		if len(fields) < 3 {
			continue
		}
		if i == 0 || strings.EqualFold(fields[0], "NAME") {
			continue
		}
		ver, err := strconv.Atoi(fields[len(fields)-1])
		if err != nil {
			continue
		}
		state := fields[len(fields)-2]
		name := strings.Join(fields[:len(fields)-2], " ")
		out = append(out, Distro{Name: name, State: state, Version: ver, Default: def})
	}
	return out
}

func isInternalDockerDistro(name string) bool {
	return strings.EqualFold(name, "docker-desktop") || strings.EqualFold(name, "docker-desktop-data")
}

// PickDistro picks the best WSL v2 Linux distro from ParseDistroList output.
// If override != "", it matches strictly (case-insensitive) and requires v2.
func PickDistro(distros []Distro, override string) (string, error) {
	if override != "" {
		if !validDistro.MatchString(override) {
			return "", fmt.Errorf("invalid WSL distro name %q", override)
		}
		for _, d := range distros {
			if strings.EqualFold(d.Name, override) {
				if d.Version != 2 {
					return "", fmt.Errorf("WSL distro %q is version %d; WSL 2 is required (`wsl --set-version %s 2`)", d.Name, d.Version, d.Name)
				}
				return d.Name, nil
			}
		}
		return "", fmt.Errorf("WSL distro %q not found in `wsl -l -v`", override)
	}

	// 1. Default WSL 2 non-Docker distro.
	for _, d := range distros {
		if d.Default && d.Version == 2 && !isInternalDockerDistro(d.Name) && validDistro.MatchString(d.Name) {
			return d.Name, nil
		}
	}
	// 2. Any currently running WSL 2 non-Docker distro.
	for _, d := range distros {
		if d.Version == 2 && strings.EqualFold(d.State, "Running") && !isInternalDockerDistro(d.Name) && validDistro.MatchString(d.Name) {
			return d.Name, nil
		}
	}
	// 3. Any installed WSL 2 non-Docker distro.
	for _, d := range distros {
		if d.Version == 2 && !isInternalDockerDistro(d.Name) && validDistro.MatchString(d.Name) {
			return d.Name, nil
		}
	}
	return "", errors.New("no WSL 2 Linux distro found; run `wsl --install -d Ubuntu-24.04`")
}

// ShQuote quotes a string safely for POSIX /bin/sh single-quoted arguments.
func ShQuote(s string) string {
	return "'" + strings.ReplaceAll(s, "'", `'\''`) + "'"
}

// ListDistros returns all registered WSL distributions.
func ListDistros(ctx context.Context) (wslExe string, distros []Distro, err error) {
	wslExe, err = exec.LookPath("wsl.exe")
	if err != nil {
		return "", nil, fmt.Errorf("wsl.exe not found: %w", err)
	}
	c := exec.CommandContext(ctx, wslExe, "-l", "-v")
	out, err := c.CombinedOutput()
	decoded := DecodeWSLOutput(out)
	if err != nil && len(strings.TrimSpace(decoded)) == 0 {
		return wslExe, nil, fmt.Errorf("wsl -l -v: %w", err)
	}
	return wslExe, ParseDistroList(decoded), nil
}

// ResolveDistro chooses the target WSL 2 distro using SANDBOXD_WSL_DISTRO or system defaults.
func ResolveDistro(ctx context.Context, winDataRoot string) (string, error) {
	if env := strings.TrimSpace(os.Getenv("SANDBOXD_WSL_DISTRO")); env != "" {
		_, distros, err := ListDistros(ctx)
		if err != nil {
			return "", err
		}
		return PickDistro(distros, env)
	}
	_, distros, err := ListDistros(ctx)
	if err != nil {
		return "", err
	}
	if winDataRoot != "" {
		if b, err := os.ReadFile(filepath.Join(winDataRoot, "wsl_distro")); err == nil {
			saved := strings.TrimSpace(string(b))
			if saved != "" {
				if d, err := PickDistro(distros, saved); err == nil {
					return d, nil
				}
			}
		}
	}
	return PickDistro(distros, "")
}

// Inspect gathers full host + WSL2 runtime readiness info.
func Inspect(ctx context.Context, winDataRoot string) (Info, error) {
	var info Info
	wslExe, distros, err := ListDistros(ctx)
	if err != nil {
		return info, err
	}
	info.WSLPath = wslExe
	info.AllDistros = distros
	distro, err := ResolveDistro(ctx, winDataRoot)
	if err != nil {
		return info, err
	}
	info.Distro = distro

	probe := `
arch=$(uname -m)
case "$arch" in x86_64|amd64) arch=amd64 ;; aarch64|arm64) arch=arm64 ;; esac
echo "arch=$arch"
echo "kernel=$(uname -r)"
echo "systemd=$([ -d /run/systemd/system ] && echo 1 || echo 0)"
echo "kvm=$([ -e /dev/kvm ] && echo 1 || echo 0)"
echo "kvm_rw=$([ -r /dev/kvm ] && [ -w /dev/kvm ] && echo 1 || echo 0)"
echo "tun=$([ -e /dev/net/tun ] && echo 1 || echo 0)"
echo "vsock=$([ -e /dev/vhost-vsock ] && echo 1 || echo 0)"
echo "firecracker=$(command -v firecracker >/dev/null 2>&1 && echo 1 || echo 0)"
echo "nft=$(command -v nft >/dev/null 2>&1 && echo 1 || echo 0)"
echo "ip=$(command -v ip >/dev/null 2>&1 && echo 1 || echo 0)"
echo "sandboxd=$(command -v sandboxd >/dev/null 2>&1 && echo 1 || echo 0)"
if [ "$(id -u)" = 0 ]; then root="/var/lib/sandboxd"; else root="$HOME/.local/share/sandboxd"; fi
dr="${SANDBOXD_ROOT:-$root}"
echo "dataroot=$dr"
chk="$dr"
while [ ! -e "$chk" ] && [ "$chk" != "/" ]; do chk=$(dirname "$chk"); done
avail=$(df -B1 "$chk" 2>/dev/null | awk 'NR==2{print $4}')
echo "free_bytes=${avail:-0}"
if [ -S /run/sandboxd/sandboxd.sock ]; then echo "sock=/run/sandboxd/sandboxd.sock"; else echo "sock=$dr/sandboxd.sock"; fi
`
	raw, err := RunRoot(ctx, distro, probe)
	if err != nil {
		return info, fmt.Errorf("probe WSL distro %s: %w (%s)", distro, err, strings.TrimSpace(string(raw)))
	}
	for _, line := range strings.Split(string(raw), "\n") {
		k, v, ok := strings.Cut(strings.TrimSpace(line), "=")
		if !ok {
			continue
		}
		switch k {
		case "arch":
			info.Arch = v
		case "kernel":
			info.KernelRelease = v
		case "systemd":
			info.HasSystemd = v == "1"
		case "kvm":
			info.HasKVM = v == "1"
		case "kvm_rw":
			info.KVMWritable = v == "1"
		case "tun":
			info.HasTun = v == "1"
		case "vsock":
			info.HasVsock = v == "1"
		case "firecracker":
			info.HasFirecracker = v == "1"
		case "nft":
			info.HasNFT = v == "1"
		case "ip":
			info.HasIP = v == "1"
		case "sandboxd":
			info.HasSandboxd = v == "1"
		case "dataroot":
			info.DataRoot = v
		case "free_bytes":
			if n, perr := strconv.ParseUint(v, 10, 64); perr == nil {
				info.FreeDiskGB = float64(n) / (1 << 30)
			}
		case "sock":
			info.SandboxdSocket = v
		}
	}
	return info, nil
}

// RunRoot executes a POSIX shell script cleanly over stdin as root inside the selected WSL distro.
func RunRoot(ctx context.Context, distro, script string) ([]byte, error) {
	if !validDistro.MatchString(distro) {
		return nil, fmt.Errorf("invalid WSL distro name %q", distro)
	}
	c := exec.CommandContext(ctx, "wsl.exe", "-d", distro, "-u", "root", "--", "sh", "-s")
	c.Stdin = strings.NewReader(strings.ReplaceAll(script, "\r\n", "\n"))
	return c.CombinedOutput()
}

// RunUser executes a POSIX shell script cleanly over stdin as the default user inside the selected WSL distro.
func RunUser(ctx context.Context, distro, script string) ([]byte, error) {
	if !validDistro.MatchString(distro) {
		return nil, fmt.Errorf("invalid WSL distro name %q", distro)
	}
	c := exec.CommandContext(ctx, "wsl.exe", "-d", distro, "--", "sh", "-s")
	c.Stdin = strings.NewReader(strings.ReplaceAll(script, "\r\n", "\n"))
	return c.CombinedOutput()
}

var (
	mountCacheMu sync.Mutex
	mountRoot    = map[string]string{} // distro -> drvfs automount root (e.g. "/mnt/")
)

func detectMountRoot(ctx context.Context, distro string) string {
	mountCacheMu.Lock()
	r := mountRoot[distro]
	mountCacheMu.Unlock()
	if r != "" {
		return r
	}
	out, err := RunUser(ctx, distro, "grep -m1 ' 9p .*drvfs\\| drvfs ' /proc/mounts | awk '{print $2}'")
	if err == nil {
		line := strings.TrimSpace(string(out))
		if idx := strings.LastIndex(line, "/"); idx > 0 {
			r = line[:idx+1]
		}
	}
	if r == "" {
		r = "/mnt/"
	}
	mountCacheMu.Lock()
	mountRoot[distro] = r
	mountCacheMu.Unlock()
	return r
}

// LooksLikeWindowsPath reports whether p looks like a Windows drive or UNC path.
func LooksLikeWindowsPath(p string) bool {
	if p == "" {
		return false
	}
	if len(p) >= 2 && ((p[0] >= 'A' && p[0] <= 'Z') || (p[0] >= 'a' && p[0] <= 'z')) && p[1] == ':' {
		return true
	}
	return strings.HasPrefix(p, `\\`)
}

// TranslateDrivePath translates an explicit drive path using a known DrvFs mount root (e.g. "/mnt/").
func TranslateDrivePath(winPath, mntRoot string) (string, bool) {
	if len(winPath) < 2 || winPath[1] != ':' {
		return "", false
	}
	c := winPath[0]
	if !((c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z')) {
		return "", false
	}
	if mntRoot == "" {
		mntRoot = "/mnt/"
	}
	if !strings.HasSuffix(mntRoot, "/") {
		mntRoot += "/"
	}
	drive := strings.ToLower(string(c))
	rest := strings.ReplaceAll(winPath[2:], `\`, "/")
	rest = strings.TrimLeft(rest, "/")
	if rest == "" {
		return strings.TrimSuffix(mntRoot+drive, "/"), true
	}
	return mntRoot + drive + "/" + rest, true
}

// ToLinuxPath converts a Windows path (drive path, relative path, or UNC WSL path) into a Linux path inside distro.
func ToLinuxPath(ctx context.Context, distro, p string) (string, error) {
	if p == "" {
		return "", nil
	}
	// Already a Linux root path? Leave as-is unless Windows UNC.
	if strings.HasPrefix(p, "/") && !LooksLikeWindowsPath(p) {
		return p, nil
	}
	// Handle \\wsl.localhost\<distro>\... or \\wsl$\<distro>\...
	if strings.HasPrefix(p, `\\wsl.localhost\`) || strings.HasPrefix(p, `\\wsl$\`) {
		trimmed := strings.TrimPrefix(strings.TrimPrefix(p, `\\wsl.localhost\`), `\\wsl$\`)
		if _, rest, ok := strings.Cut(trimmed, `\`); ok {
			return "/" + strings.ReplaceAll(rest, `\`, "/"), nil
		}
		return "/", nil
	}
	if !filepath.IsAbs(p) && !LooksLikeWindowsPath(p) {
		if abs, err := filepath.Abs(p); err == nil {
			p = abs
		}
	}
	if distro != "" {
		out, err := exec.CommandContext(ctx, "wsl.exe", "-d", distro, "--", "wslpath", "-u", p).Output()
		if err == nil {
			res := strings.TrimSpace(string(out))
			if res != "" {
				return res, nil
			}
		}
		if lp, ok := TranslateDrivePath(p, detectMountRoot(ctx, distro)); ok {
			return lp, nil
		}
	}
	if lp, ok := TranslateDrivePath(p, "/mnt/"); ok {
		return lp, nil
	}
	return "", fmt.Errorf("cannot map Windows path %q into WSL Linux path", p)
}

// LocalConnection returns the saved local Windows endpoint & bearer token if present.
func LocalConnection(winDataRoot string) (endpoint, token, distro string) {
	if b, err := os.ReadFile(filepath.Join(winDataRoot, "endpoint")); err == nil {
		endpoint = strings.TrimSpace(string(b))
	}
	if b, err := os.ReadFile(filepath.Join(winDataRoot, "token")); err == nil {
		token = strings.TrimSpace(string(b))
	}
	if b, err := os.ReadFile(filepath.Join(winDataRoot, "wsl_distro")); err == nil {
		distro = strings.TrimSpace(string(b))
	}
	return endpoint, token, distro
}

// WriteConnection saves endpoint, bearer token (0600), and WSL distro into Windows LocalAppData cleanly.
func WriteConnection(winDataRoot, endpoint, token, distro string) error {
	if err := os.MkdirAll(winDataRoot, 0o700); err != nil {
		return err
	}
	if endpoint != "" {
		if err := os.WriteFile(filepath.Join(winDataRoot, "endpoint"), []byte(strings.TrimSpace(endpoint)+"\n"), 0o600); err != nil {
			return err
		}
	}
	if token != "" {
		if err := os.WriteFile(filepath.Join(winDataRoot, "token"), []byte(strings.TrimSpace(token)+"\n"), 0o600); err != nil {
			return err
		}
	}
	if distro != "" {
		if err := os.WriteFile(filepath.Join(winDataRoot, "wsl_distro"), []byte(strings.TrimSpace(distro)+"\n"), 0o600); err != nil {
			return err
		}
	}
	return nil
}

// VHDXHostPath returns the Windows directory backing the WSL2 distro's ext4.vhdx, if found in HKCU\Lxss.
func VHDXHostPath(distro string) string {
	k, err := registry.OpenKey(registry.CURRENT_USER, `Software\Microsoft\Windows\CurrentVersion\Lxss`, registry.ENUMERATE_SUB_KEYS)
	if err != nil {
		return ""
	}
	defer k.Close()
	subs, err := k.ReadSubKeyNames(-1)
	if err != nil {
		return ""
	}
	for _, sub := range subs {
		sk, err := registry.OpenKey(k, sub, registry.QUERY_VALUE)
		if err != nil {
			continue
		}
		name, _, err1 := sk.GetStringValue("DistributionName")
		base, _, err2 := sk.GetStringValue("BasePath")
		sk.Close()
		if err1 == nil && err2 == nil && strings.EqualFold(strings.TrimSpace(name), distro) {
			return strings.TrimPrefix(base, `\\?\`)
		}
	}
	return ""
}
