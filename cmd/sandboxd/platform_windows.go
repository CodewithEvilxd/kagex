//go:build windows

package main

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"net"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"os/signal"
	"path/filepath"
	"strconv"
	"strings"
	"syscall"
	"time"
	"unicode/utf16"
	"unsafe"

	"github.com/spf13/cobra"
	"golang.org/x/sys/windows"
	"golang.org/x/sys/windows/registry"
	"gopkg.in/yaml.v3"

	"github.com/codewithevilxd/kagex/internal/config"
	"github.com/codewithevilxd/kagex/internal/platform"
	"github.com/codewithevilxd/kagex/internal/winwsl"
)

const (
	winRunRegKey  = `Software\Microsoft\Windows\CurrentVersion\Run`
	winRunRegName = "KagexSandboxd"
)

// wslSetupScript provisions Firecracker, jailer, nftables, iproute2, and e2fsprogs in any Linux/WSL2 distro.
const wslSetupScript = `set -eu
[ "$(id -u)" = 0 ] || { echo "must run as root inside WSL2" >&2; exit 1; }
ARCH="$(uname -m)"
FC_VERSION="${FC_VERSION:-v1.12.1}"

if command -v apt-get >/dev/null 2>&1; then
  apt-get update -q
  DEBIAN_FRONTEND=noninteractive apt-get install -y -q nftables iproute2 curl ca-certificates e2fsprogs xz-utils tar
elif command -v dnf >/dev/null 2>&1; then
  dnf install -y -q nftables iproute curl ca-certificates e2fsprogs xz tar
elif command -v pacman >/dev/null 2>&1; then
  pacman -Sy --noconfirm --needed nftables iproute2 curl ca-certificates e2fsprogs xz tar
elif command -v apk >/dev/null 2>&1; then
  apk add --no-cache nftables iproute2 curl ca-certificates e2fsprogs xz tar
else
  echo "unsupported WSL distro package manager; install nftables, iproute2, curl, e2fsprogs manually" >&2
  exit 1
fi

if ! command -v firecracker >/dev/null 2>&1; then
  t="$(mktemp -d)"
  trap 'rm -rf "$t"' EXIT
  base="https://github.com/firecracker-microvm/firecracker/releases/download/${FC_VERSION}"
  tgz="firecracker-${FC_VERSION}-${ARCH}.tgz"
  curl -4 -fsSL --retry 3 -o "$t/$tgz" "$base/$tgz" || curl -fsSL --retry 3 -o "$t/$tgz" "$base/$tgz"
  curl -4 -fsSL --retry 3 -o "$t/$tgz.sha256.txt" "$base/$tgz.sha256.txt" || curl -fsSL --retry 3 -o "$t/$tgz.sha256.txt" "$base/$tgz.sha256.txt"
  (cd "$t" && sha256sum -c "$tgz.sha256.txt")
  tar -xzf "$t/$tgz" -C "$t"
  install -m 0755 "$t/release-${FC_VERSION}-${ARCH}/firecracker-${FC_VERSION}-${ARCH}" /usr/local/bin/firecracker
  install -m 0755 "$t/release-${FC_VERSION}-${ARCH}/jailer-${FC_VERSION}-${ARCH}" /usr/local/bin/jailer
fi

modprobe tun 2>/dev/null || true
modprobe vhost_vsock 2>/dev/null || true
firecracker --version
nft --version
`

func tcpAddrFromConfig(cfg *config.Config) string {
	addr := strings.TrimSpace(cfg.TCPListen)
	if addr == "" {
		return winwsl.DefaultTCPAddr
	}
	return addr
}

func endpointURLFromAddr(addr string) string {
	addr = strings.TrimSpace(addr)
	if addr == "" {
		addr = winwsl.DefaultTCPAddr
	}
	if strings.HasPrefix(addr, "http://") || strings.HasPrefix(addr, "https://") {
		return addr
	}
	if strings.HasPrefix(addr, ":") {
		addr = "127.0.0.1" + addr
	}
	return "http://" + addr
}

func endpointURLFromConfig(cfg *config.Config) string {
	return endpointURLFromAddr(tcpAddrFromConfig(cfg))
}

func hostPortFromEndpoint(ep string) string {
	u, err := url.Parse(ep)
	if err == nil && u.Host != "" {
		return u.Host
	}
	return strings.TrimPrefix(strings.TrimPrefix(ep, "http://"), "https://")
}

// probeSandboxdHTTP checks whether ep reaches an active sandboxd instance and
// distinguishes a port occupied on Windows by a non-sandboxd process (e.g. AnyDesk on 7070).
func probeSandboxdHTTP(ep string) (isSandboxd bool, portConflict bool) {
	c := &http.Client{Timeout: time.Second}
	resp, err := c.Get(strings.TrimRight(ep, "/") + "/v1/health")
	if err == nil {
		resp.Body.Close()
		if resp.Header.Get("X-Sandboxd-Version") != "" &&
			(resp.StatusCode == http.StatusOK || resp.StatusCode == http.StatusUnauthorized) {
			return true, false
		}
		return false, true
	}
	hp := hostPortFromEndpoint(ep)
	if hp != "" {
		if conn, derr := net.DialTimeout("tcp", hp, 200*time.Millisecond); derr == nil {
			conn.Close()
			return false, true
		}
	}
	return false, false
}

// winPortFreeOnHost verifies that no Windows process holds addr (catching both
// exclusive binds and non-exclusive wildcard 0.0.0.0 / :: listeners like AnyDesk).
func winPortFreeOnHost(addr string) bool {
	host, port, err := net.SplitHostPort(addr)
	if err != nil || port == "" {
		return false
	}
	if host == "" {
		host = "127.0.0.1"
	}
	for _, target := range []string{net.JoinHostPort("127.0.0.1", port), net.JoinHostPort("::1", port)} {
		if conn, derr := net.DialTimeout("tcp", target, 150*time.Millisecond); derr == nil {
			conn.Close()
			return false
		}
	}
	ln, lerr := net.Listen("tcp", net.JoinHostPort(host, port))
	if lerr != nil {
		return false
	}
	_ = ln.Close()
	return true
}

func wslPortFree(ctx context.Context, distro, port string) bool {
	if _, err := strconv.Atoi(port); err != nil {
		return false
	}
	script := fmt.Sprintf("if command -v ss >/dev/null 2>&1; then ss -tlnH | awk '{print $4}' | grep -qE '[:.]%s$' && exit 1 || exit 0; fi\n", port)
	_, err := winwsl.RunRoot(ctx, distro, script)
	return err == nil
}

func resolveServeTCPAddr(ctx context.Context, distro, configured string) (string, error) {
	ep := endpointURLFromAddr(configured)
	if isSandboxd, _ := probeSandboxdHTTP(ep); isSandboxd {
		return "", fmt.Errorf("another sandboxd is already listening on %s", ep)
	}
	host, port, err := net.SplitHostPort(configured)
	if err != nil || port == "" {
		return "", fmt.Errorf("invalid tcp_listen address %q", configured)
	}
	if host == "" {
		host = "127.0.0.1"
	}
	if winPortFreeOnHost(net.JoinHostPort(host, port)) && wslPortFree(ctx, distro, port) {
		return net.JoinHostPort(host, port), nil
	}
	if configured != winwsl.DefaultTCPAddr {
		return "", fmt.Errorf("port %s is unavailable or occupied on Windows/WSL2 (e.g. AnyDesk uses 7070); free it or remove tcp_listen to auto-select from %s", configured, winwsl.DefaultTCPAddr)
	}
	for candidate := 17071; candidate <= 17120; candidate++ {
		p := strconv.Itoa(candidate)
		addr := net.JoinHostPort(host, p)
		if winPortFreeOnHost(addr) && wslPortFree(ctx, distro, p) {
			return addr, nil
		}
	}
	return "", fmt.Errorf("no free loopback TCP port found between 17070 and 17120")
}

// mergeWSLConfigYAML merges any user overrides from Windows config.yaml into
// the WSL2 daemon config while keeping WSL-internal data_root, socket, and tcp_listen.
func mergeWSLConfigYAML(winCfgPath, tcpAddr string) ([]byte, error) {
	m := map[string]any{}
	if raw, err := os.ReadFile(winCfgPath); err == nil && len(strings.TrimSpace(string(raw))) > 0 {
		if err := yaml.Unmarshal(raw, &m); err != nil {
			return nil, fmt.Errorf("parse %s: %w", winCfgPath, err)
		}
		if m == nil {
			m = map[string]any{}
		}
	}
	m["data_root"] = "/var/lib/sandboxd"
	m["socket"] = "/run/sandboxd/sandboxd.sock"
	m["tcp_listen"] = tcpAddr
	out, err := yaml.Marshal(m)
	if err != nil {
		return nil, err
	}
	return append([]byte("# sandboxd WSL2 configuration (managed by sandboxd.exe)\n"), out...), nil
}

func ensureWSLConfigAndToken(ctx context.Context, distro, winCfgPath, tcpAddr string) (string, error) {
	cfgBytes, err := mergeWSLConfigYAML(winCfgPath, tcpAddr)
	if err != nil {
		return "", err
	}
	b64 := base64.StdEncoding.EncodeToString(cfgBytes)
	script := fmt.Sprintf(`set -eu
mkdir -p /etc/sandboxd /var/lib/sandboxd /run/sandboxd
chmod 700 /var/lib/sandboxd
printf '%%s' %s | base64 -d > /etc/sandboxd/config.yaml.tmp
chmod 600 /etc/sandboxd/config.yaml.tmp
mv /etc/sandboxd/config.yaml.tmp /etc/sandboxd/config.yaml
/usr/local/bin/sandboxd token
`, winwsl.ShQuote(b64))
	out, err := winwsl.RunRoot(ctx, distro, script)
	if err != nil {
		return "", fmt.Errorf("sync WSL daemon token/config: %w (%s)", err, strings.TrimSpace(string(out)))
	}
	lines := strings.Fields(string(out))
	if len(lines) == 0 {
		return "", errors.New("sandboxd token in WSL returned empty output")
	}
	tok := lines[len(lines)-1]
	if !strings.HasPrefix(tok, "sbx_") {
		return "", fmt.Errorf("unexpected token from WSL daemon: %q", tok)
	}
	return tok, nil
}

var (
	k32             = windows.NewLazySystemDLL("kernel32.dll")
	procFreeConsole = k32.NewProc("FreeConsole")
	procIsInJob     = k32.NewProc("IsProcessInJob")
)

func setupBackgroundLogPlatform(logFile string) (bool, func(), error) {
	_, _, _ = procFreeConsole.Call()
	_ = os.Setenv("KAGEX_DAEMON_BACKGROUND", "1")
	if err := os.MkdirAll(filepath.Dir(logFile), 0o700); err != nil {
		return true, nil, err
	}
	f, err := os.OpenFile(logFile, os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0o600)
	if err != nil {
		return true, nil, err
	}
	os.Stdout = f
	os.Stderr = f
	_ = windows.SetStdHandle(windows.STD_OUTPUT_HANDLE, windows.Handle(f.Fd()))
	_ = windows.SetStdHandle(windows.STD_ERROR_HANDLE, windows.Handle(f.Fd()))
	return true, func() { _ = f.Close() }, nil
}

func runDaemonServePlatform(cfg *config.Config, debug bool, metricsListen, otlpEndpoint, logFile string) (bool, error) {
	_, _, _ = procFreeConsole.Call()
	if logFile == "" {
		logFile = cfg.Dir("sandboxd.log")
	}
	if err := startDetachedWindowsDaemon(cfg, debug, metricsListen, otlpEndpoint, logFile); err != nil {
		return true, err
	}
	return true, nil
}

func canBreakawayFromJob() (inJob bool, canDirectBreakaway bool) {
	var isIn int32
	if procIsInJob.Find() == nil {
		r1, _, _ := procIsInJob.Call(uintptr(windows.CurrentProcess()), 0, uintptr(unsafe.Pointer(&isIn)))
		if r1 == 0 {
			return false, true
		}
		inJob = isIn != 0
	}
	if !inJob {
		return false, true
	}
	var info windows.JOBOBJECT_EXTENDED_LIMIT_INFORMATION
	var retLen uint32
	err := windows.QueryInformationJobObject(
		0,
		windows.JobObjectExtendedLimitInformation,
		uintptr(unsafe.Pointer(&info)),
		uint32(unsafe.Sizeof(info)),
		&retLen,
	)
	if err != nil {
		return true, false
	}
	const allowBreakaway = windows.JOB_OBJECT_LIMIT_BREAKAWAY_OK | windows.JOB_OBJECT_LIMIT_SILENT_BREAKAWAY_OK
	return true, info.BasicLimitInformation.LimitFlags&allowBreakaway != 0
}

func encodePSUTF16B64(script string) string {
	u := utf16.Encode([]rune(script))
	b := make([]byte, len(u)*2)
	for i, v := range u {
		b[i*2] = byte(v)
		b[i*2+1] = byte(v >> 8)
	}
	return base64.StdEncoding.EncodeToString(b)
}

func startOutOfJobWMI(cmdLine string) (int, error) {
	escaped := strings.ReplaceAll(cmdLine, "'", "''")
	ps := fmt.Sprintf(
		"$r = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = '%s' }; if ($r.ReturnValue -ne 0) { exit ([int]$r.ReturnValue) }; Write-Output $r.ProcessId",
		escaped,
	)
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	c := exec.CommandContext(ctx, "powershell.exe", "-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-EncodedCommand", encodePSUTF16B64(ps))
	c.SysProcAttr = &syscall.SysProcAttr{CreationFlags: windows.CREATE_NO_WINDOW, HideWindow: true}
	out, err := c.CombinedOutput()
	if err != nil {
		return 0, fmt.Errorf("WMI Win32_Process.Create: %w (%s)", err, strings.TrimSpace(string(out)))
	}
	pid, err := strconv.Atoi(strings.TrimSpace(string(out)))
	if err != nil || pid <= 0 {
		return 0, fmt.Errorf("unexpected WMI PID output %q", strings.TrimSpace(string(out)))
	}
	return pid, nil
}

func startOutOfJobSchtasks(cmdLine string) error {
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	const taskName = "KagexSandboxdBg"
	create := exec.CommandContext(ctx, "schtasks.exe", "/Create", "/TN", taskName, "/TR", cmdLine, "/SC", "ONCE", "/ST", "23:59", "/RL", "LIMITED", "/F")
	create.SysProcAttr = &syscall.SysProcAttr{CreationFlags: windows.CREATE_NO_WINDOW, HideWindow: true}
	if out, err := create.CombinedOutput(); err != nil {
		return fmt.Errorf("schtasks create: %w (%s)", err, strings.TrimSpace(string(out)))
	}
	defer func() {
		del := exec.Command("schtasks.exe", "/Delete", "/TN", taskName, "/F")
		del.SysProcAttr = &syscall.SysProcAttr{CreationFlags: windows.CREATE_NO_WINDOW, HideWindow: true}
		_ = del.Run()
	}()
	run := exec.CommandContext(ctx, "schtasks.exe", "/Run", "/TN", taskName)
	run.SysProcAttr = &syscall.SysProcAttr{CreationFlags: windows.CREATE_NO_WINDOW, HideWindow: true}
	if out, err := run.CombinedOutput(); err != nil {
		return fmt.Errorf("schtasks run: %w (%s)", err, strings.TrimSpace(string(out)))
	}
	time.Sleep(300 * time.Millisecond)
	return nil
}

func startDetachedWindowsDaemon(cfg *config.Config, debug bool, metricsListen, otlpEndpoint, logFile string) error {
	ep, _, _ := winwsl.LocalConnection(cfg.DataRoot)
	if ep == "" {
		ep = endpointURLFromConfig(cfg)
	}
	if isSandboxd, _ := probeSandboxdHTTP(ep); isSandboxd {
		return fmt.Errorf("another sandboxd is already listening on %s", ep)
	}
	exe, err := os.Executable()
	if err != nil {
		return err
	}
	exe, _ = filepath.EvalSymlinks(exe)
	if err := os.MkdirAll(cfg.DataRoot, 0o700); err != nil {
		return err
	}

	args := []string{"serve", "--background", "--log", logFile}
	if debug {
		args = append(args, "--debug")
	}
	if metricsListen != "" {
		args = append(args, "--metrics-listen", metricsListen)
	}
	if otlpEndpoint != "" {
		args = append(args, "--otlp-endpoint", otlpEndpoint)
	}

	inJob, canBreakaway := canBreakawayFromJob()
	if !inJob || canBreakaway {
		f, ferr := os.OpenFile(logFile, os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0o600)
		if ferr != nil {
			return ferr
		}
		flags := uint32(windows.CREATE_NO_WINDOW | windows.DETACHED_PROCESS | syscall.CREATE_NEW_PROCESS_GROUP)
		if inJob {
			flags |= windows.CREATE_BREAKAWAY_FROM_JOB
		}
		cmd := exec.Command(exe, args...)
		cmd.Stdout = f
		cmd.Stderr = f
		cmd.SysProcAttr = &syscall.SysProcAttr{
			CreationFlags: flags,
			HideWindow:    true,
		}
		startErr := cmd.Start()
		_ = f.Close()
		if startErr == nil {
			_ = os.WriteFile(cfg.Dir("daemon.pid"), []byte(strconv.Itoa(cmd.Process.Pid)+"\n"), 0o600)
			_ = cmd.Process.Release()
			return nil
		}
	}

	cmdLine := windows.ComposeCommandLine(append([]string{exe}, args...))
	if pid, werr := startOutOfJobWMI(cmdLine); werr == nil {
		_ = os.WriteFile(cfg.Dir("daemon.pid"), []byte(strconv.Itoa(pid)+"\n"), 0o600)
		return nil
	} else if serr := startOutOfJobSchtasks(cmdLine); serr == nil {
		return nil
	} else {
		return fmt.Errorf("start background daemon out of job: WMI (%v); schtasks (%w)", werr, serr)
	}
}

func waitDaemonHealthy(ep, tok string, timeout time.Duration) (string, bool) {
	c := &http.Client{Timeout: 2 * time.Second}
	deadline := time.Now().Add(timeout)
	baseStatus := ""
	for time.Now().Before(deadline) {
		req, err := http.NewRequest(http.MethodGet, strings.TrimRight(ep, "/")+"/v1/health", nil)
		if err == nil {
			if tok != "" {
				req.Header.Set("Authorization", "Bearer "+tok)
			}
			resp, err := c.Do(req)
			if err == nil {
				var body struct {
					Status             string `json:"status"`
					BaseTemplateStatus string `json:"base_template_status"`
				}
				_ = json.NewDecoder(resp.Body).Decode(&body)
				resp.Body.Close()
				if resp.StatusCode == http.StatusOK && body.Status == "ok" {
					baseStatus = body.BaseTemplateStatus
					if baseStatus == "ready" {
						return baseStatus, true
					}
				} else if resp.StatusCode == http.StatusUnauthorized && resp.Header.Get("X-Sandboxd-Version") != "" {
					return "", true
				}
			}
		}
		time.Sleep(500 * time.Millisecond)
	}
	return baseStatus, baseStatus != ""
}

func configPlatform(cfg *config.Config) (bool, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	distro, err := winwsl.ResolveDistro(ctx, cfg.DataRoot)
	if err != nil {
		return true, err
	}
	tcpAddr := tcpAddrFromConfig(cfg)
	if _, err := ensureWSLConfigAndToken(ctx, distro, config.Path(cfg.DataRoot), tcpAddr); err != nil {
		return true, err
	}
	out, err := winwsl.RunRoot(ctx, distro, "/usr/local/bin/sandboxd config")
	if err != nil {
		return true, fmt.Errorf("read WSL daemon config: %w (%s)", err, strings.TrimSpace(string(out)))
	}
	fmt.Printf("# Windows config overrides: %s\n", config.Path(cfg.DataRoot))
	fmt.Print(string(out))
	return true, nil
}

func stopWindowsDaemon(ctx context.Context, cfg *config.Config) {
	if distro, err := winwsl.ResolveDistro(ctx, cfg.DataRoot); err == nil {
		_, _ = winwsl.RunRoot(ctx, distro, `pkill -TERM -x sandboxd 2>/dev/null || true
i=0
while [ "$i" -lt 20 ] && pgrep -x sandboxd >/dev/null 2>&1; do
  sleep 0.5
  i=$((i + 1))
done
pkill -KILL -x firecracker 2>/dev/null || true`)
	}
	pidFile := cfg.Dir("daemon.pid")
	if b, err := os.ReadFile(pidFile); err == nil {
		if pid, perr := strconv.Atoi(strings.TrimSpace(string(b))); perr == nil && pid > 0 {
			if p, err := os.FindProcess(pid); err == nil {
				_ = p.Kill()
			}
		}
		_ = os.Remove(pidFile)
	}
}

func runSetupWSL(ctx context.Context, distro string) error {
	c := exec.CommandContext(ctx, "wsl.exe", "-d", distro, "-u", "root", "--", "sh", "-s")
	c.Stdin = strings.NewReader(strings.ReplaceAll(wslSetupScript, "\r\n", "\n"))
	c.Stdout = os.Stdout
	c.Stderr = os.Stderr
	return c.Run()
}

func runServePlatform(cfg *config.Config, debug bool, metricsListen, otlpEndpoint string, log *slog.Logger) (bool, error) {
	return true, serveWindows(cfg, debug, metricsListen, otlpEndpoint, log)
}

func serveWindows(cfg *config.Config, debug bool, metricsListen, otlpEndpoint string, log *slog.Logger) error {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	if err := os.MkdirAll(cfg.DataRoot, 0o700); err != nil {
		return err
	}
	muName, err := windows.UTF16PtrFromString("Local\\KagexSandboxdServe")
	if err == nil {
		h, merr := windows.CreateMutex(nil, false, muName)
		if h != 0 {
			defer windows.CloseHandle(h)
		}
		if errors.Is(merr, windows.ERROR_ALREADY_EXISTS) {
			return errors.New("another sandboxd instance is already running or starting")
		}
	}

	info, err := winwsl.Inspect(ctx, cfg.DataRoot)
	if err != nil {
		return err
	}
	if !info.HasKVM || !info.KVMWritable {
		return errors.New("WSL2 /dev/kvm is missing or inaccessible; run `sandboxd doctor`")
	}
	if !info.HasFirecracker || !info.HasNFT || !info.HasIP {
		return errors.New("WSL2 dependencies missing (firecracker/nftables/iproute2); run `sandboxd setup-wsl`")
	}
	if !info.HasSandboxd {
		return errors.New("WSL2 sandboxd binary not installed; run `sandboxd install --artifacts _out`")
	}
	if runningOut, _ := winwsl.RunRoot(ctx, info.Distro, "pgrep -x sandboxd >/dev/null 2>&1 && echo running || true"); strings.TrimSpace(string(runningOut)) == "running" {
		return fmt.Errorf("another sandboxd is already running inside WSL2 (%s)", info.Distro)
	}

	tcpAddr, err := resolveServeTCPAddr(ctx, info.Distro, tcpAddrFromConfig(cfg))
	if err != nil {
		return err
	}
	ep := endpointURLFromAddr(tcpAddr)

	tok, err := ensureWSLConfigAndToken(ctx, info.Distro, config.Path(cfg.DataRoot), tcpAddr)
	if err != nil {
		return err
	}
	if err := winwsl.WriteConnection(cfg.DataRoot, ep, tok, info.Distro); err != nil {
		return err
	}
	pidPath := cfg.Dir("daemon.pid")
	myPID := strconv.Itoa(os.Getpid()) + "\n"
	_ = os.WriteFile(pidPath, []byte(myPID), 0o600)
	defer func() {
		if cur, rerr := os.ReadFile(pidPath); rerr == nil && strings.TrimSpace(string(cur)) == strings.TrimSpace(myPID) {
			_ = os.Remove(pidPath)
		}
	}()

	log.Info("starting sandboxd Firecracker engine in WSL2", "distro", info.Distro, "arch", info.Arch, "endpoint", ep, "win_data_root", cfg.DataRoot)

	wslArgs := []string{"-d", info.Distro, "-u", "root", "--", "/usr/local/bin/sandboxd", "serve"}
	if debug {
		wslArgs = append(wslArgs, "--debug")
	}
	if metricsListen != "" {
		wslArgs = append(wslArgs, "--metrics-listen", metricsListen)
	}
	if otlpEndpoint != "" {
		wslArgs = append(wslArgs, "--otlp-endpoint", otlpEndpoint)
	}

	cmd := exec.Command("wsl.exe", wslArgs...)
	cmd.Stdout = os.Stdout
	cmd.Stderr = os.Stderr
	if os.Getenv("KAGEX_DAEMON_BACKGROUND") == "1" {
		cmd.SysProcAttr = &syscall.SysProcAttr{
			CreationFlags: windows.CREATE_NO_WINDOW | syscall.CREATE_NEW_PROCESS_GROUP,
			HideWindow:    true,
		}
	}
	if err := cmd.Start(); err != nil {
		return err
	}

	waitDone := make(chan error, 1)
	go func() { waitDone <- cmd.Wait() }()

	select {
	case err := <-waitDone:
		return err
	case <-ctx.Done():
		log.Info("stopping WSL2 sandboxd cleanly (pausing sandboxes to disk)...")
		shutCtx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
		defer cancel()
		_, _ = winwsl.RunRoot(shutCtx, info.Distro, "pkill -TERM -x sandboxd 2>/dev/null || true")
		select {
		case err := <-waitDone:
			return err
		case <-time.After(15 * time.Second):
			_ = cmd.Process.Kill()
			return nil
		}
	}
}

func installPlatform(cfg *config.Config, artifacts string, noService bool) (bool, error) {
	return true, installWindows(cfg, artifacts, noService)
}

func installWindows(cfg *config.Config, artifacts string, noService bool) error {
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Minute)
	defer cancel()

	info, err := winwsl.Inspect(ctx, cfg.DataRoot)
	if err != nil {
		return err
	}
	arch := info.Arch
	if arch == "" {
		arch = "amd64"
	}

	// Verify artifacts on Windows before provisioning WSL2.
	absArt, err := filepath.Abs(artifacts)
	if err != nil {
		return err
	}
	required := []string{
		filepath.Join(absArt, "images", "vmlinux-"+arch),
		filepath.Join(absArt, "images", "base-rootfs-"+arch+".ext4"),
		filepath.Join(absArt, "bin", "sandbox-agent-linux-"+arch),
		filepath.Join(absArt, "bin", "linux-"+arch, "sandboxd"),
		filepath.Join(absArt, "bin", "linux-"+arch, "sandboxctl"),
	}
	for _, p := range required {
		if _, err := os.Stat(p); err != nil {
			return fmt.Errorf("missing artifact %s (run `scripts\\build-windows.ps1` and rootfs/kernel image build): %w", p, err)
		}
	}

	if !info.HasFirecracker || !info.HasNFT || !info.HasIP {
		fmt.Printf("Installing Firecracker + nftables runtime dependencies inside WSL2 (%s)...\n", info.Distro)
		if err := runSetupWSL(ctx, info.Distro); err != nil {
			return fmt.Errorf("WSL2 dependency setup failed: %w", err)
		}
	}

	wslArt, err := winwsl.ToLinuxPath(ctx, info.Distro, absArt)
	if err != nil {
		return err
	}
	tcpAddr := tcpAddrFromConfig(cfg)
	if savedEP, _, _ := winwsl.LocalConnection(cfg.DataRoot); savedEP != "" {
		if up, _ := probeSandboxdHTTP(savedEP); up {
			if hp := hostPortFromEndpoint(savedEP); hp != "" {
				tcpAddr = hp
			}
		}
	}
	if up, _ := probeSandboxdHTTP(endpointURLFromAddr(tcpAddr)); !up {
		if resolved, rerr := resolveServeTCPAddr(ctx, info.Distro, tcpAddr); rerr == nil {
			tcpAddr = resolved
		} else {
			fmt.Fprintf(os.Stderr, "note: endpoint %s (%v)\n", tcpAddr, rerr)
		}
	}
	installScript := fmt.Sprintf(`set -eu
SRC=%s
ARCH=%s
install -m 0755 "$SRC/bin/linux-$ARCH/sandboxd" /usr/local/bin/sandboxd
install -m 0755 "$SRC/bin/linux-$ARCH/sandboxctl" /usr/local/bin/sandboxctl
if [ -f "$SRC/bin/linux-$ARCH/sandbox-mcp" ]; then
  install -m 0755 "$SRC/bin/linux-$ARCH/sandbox-mcp" /usr/local/bin/sandbox-mcp
fi
mkdir -p /var/lib/sandboxd-artifacts/images /var/lib/sandboxd-artifacts/bin
ln -sf "$SRC/images/vmlinux-$ARCH" "/var/lib/sandboxd-artifacts/images/vmlinux-$ARCH"
ln -sf "$SRC/images/base-rootfs-$ARCH.ext4" "/var/lib/sandboxd-artifacts/images/base-rootfs-$ARCH.ext4"
if [ -f "$SRC/images/base-rootfs-$ARCH.ext4.sha256" ]; then
  ln -sf "$SRC/images/base-rootfs-$ARCH.ext4.sha256" "/var/lib/sandboxd-artifacts/images/base-rootfs-$ARCH.ext4.sha256"
fi
ln -sf "$SRC/bin/sandbox-agent-linux-$ARCH" "/var/lib/sandboxd-artifacts/bin/sandbox-agent-linux-$ARCH"
inst_out=$(/usr/local/bin/sandboxd install --artifacts /var/lib/sandboxd-artifacts --no-service)
printf '%%s\n' "$inst_out" | grep -v '^skipped service registration;' || true
`, winwsl.ShQuote(wslArt), winwsl.ShQuote(arch))

	c := exec.CommandContext(ctx, "wsl.exe", "-d", info.Distro, "-u", "root", "--", "sh", "-s")
	c.Stdin = strings.NewReader(strings.ReplaceAll(installScript, "\r\n", "\n"))
	c.Stdout = os.Stdout
	c.Stderr = os.Stderr
	if err := c.Run(); err != nil {
		return fmt.Errorf("WSL2 install failed: %w", err)
	}

	winCfgPath := config.Path(cfg.DataRoot)
	if _, err := os.Stat(winCfgPath); errors.Is(err, os.ErrNotExist) {
		_ = os.MkdirAll(cfg.DataRoot, 0o700)
		starter := "# sandboxd Windows configuration overrides (every field is optional).\n" +
			"# Settings here (budgets, defaults, warm_pool, network, sync, telemetry, ...) are synced into WSL2 on start.\n"
		if err := os.WriteFile(winCfgPath, []byte(starter), 0o600); err == nil {
			fmt.Println("wrote", winCfgPath)
		}
	}

	tok, err := ensureWSLConfigAndToken(ctx, info.Distro, winCfgPath, tcpAddr)
	if err != nil {
		return err
	}
	ep := endpointURLFromAddr(tcpAddr)
	if err := winwsl.WriteConnection(cfg.DataRoot, ep, tok, info.Distro); err != nil {
		return err
	}
	fmt.Printf("Windows endpoint saved to %s (daemon: %s, distro: %s)\n", cfg.DataRoot, ep, info.Distro)

	if noService {
		fmt.Println("skipped startup registration; run `sandboxd serve` yourself")
		return nil
	}

	exe, err := os.Executable()
	if err != nil {
		return err
	}
	exe, _ = filepath.EvalSymlinks(exe)
	if err := registerWinStartup(exe); err != nil {
		return fmt.Errorf("register login startup entry: %w", err)
	}
	logPath := cfg.Dir("sandboxd.log")
	fmt.Printf("registered per-user Windows login startup (%s -> \"%s\" serve --daemon)\n", winRunRegName, exe)
	if isSandboxd, _ := probeSandboxdHTTP(ep); isSandboxd {
		fmt.Printf("daemon already listening on %s (logs: %s)\n", ep, logPath)
		return nil
	}
	if err := startDetachedWindowsDaemon(cfg, false, "", "", logPath); err != nil {
		return fmt.Errorf("start background daemon: %w", err)
	}
	if baseSt, ok := waitDaemonHealthy(ep, tok, 45*time.Second); ok {
		fmt.Printf("started background daemon on %s (base_template=%s, logs: %s)\n", ep, baseSt, logPath)
	} else {
		fmt.Printf("started background daemon (initializing in background; logs: %s)\n", logPath)
	}
	return nil
}

func registerWinStartup(exe string) error {
	k, _, err := registry.CreateKey(registry.CURRENT_USER, winRunRegKey, registry.SET_VALUE)
	if err != nil {
		return err
	}
	defer k.Close()
	val := fmt.Sprintf(`"%s" serve --daemon`, exe)
	return k.SetStringValue(winRunRegName, val)
}

func removeWinStartup() error {
	k, err := registry.OpenKey(registry.CURRENT_USER, winRunRegKey, registry.SET_VALUE)
	if err != nil {
		if errors.Is(err, registry.ErrNotExist) {
			return nil
		}
		return err
	}
	defer k.Close()
	err = k.DeleteValue(winRunRegName)
	if errors.Is(err, registry.ErrNotExist) {
		return nil
	}
	return err
}

func uninstallPlatform(cfg *config.Config, purge bool) (bool, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	stopWindowsDaemon(ctx, cfg)
	if err := removeWinStartup(); err != nil {
		return true, err
	}
	fmt.Println("removed Windows login startup entry", winRunRegName)
	if purge {
		if distro, err := winwsl.ResolveDistro(ctx, cfg.DataRoot); err == nil {
			_, _ = winwsl.RunRoot(ctx, distro, "/usr/local/bin/sandboxd uninstall --purge --yes 2>/dev/null || rm -rf /var/lib/sandboxd /etc/sandboxd")
			fmt.Printf("purged WSL2 sandboxd state inside %s\n", distro)
		}
	}
	return true, nil
}

func tokenPlatform(cfg *config.Config) (bool, string, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	distro, err := winwsl.ResolveDistro(ctx, cfg.DataRoot)
	if err != nil {
		_, tok, _ := winwsl.LocalConnection(cfg.DataRoot)
		if tok != "" {
			return true, tok, nil
		}
		return true, "", err
	}
	tok, err := ensureWSLConfigAndToken(ctx, distro, config.Path(cfg.DataRoot), tcpAddrFromConfig(cfg))
	if err != nil {
		return true, "", err
	}
	_ = winwsl.WriteConnection(cfg.DataRoot, endpointURLFromConfig(cfg), tok, distro)
	return true, tok, nil
}

func extraDoctorChecks(cfg *config.Config) []platform.Check {
	var checks []platform.Check
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	info, err := winwsl.Inspect(ctx, cfg.DataRoot)
	if err == nil {
		arch := info.Arch
		if arch == "" {
			arch = "amd64"
		}
		out, _ := winwsl.RunRoot(ctx, info.Distro, fmt.Sprintf(`for f in vmlinux-%[1]s sandbox-agent-linux-%[1]s base-rootfs-%[1]s.ext4; do [ -e "/var/lib/sandboxd/kernels/$f" ] && echo "1:$f" || echo "0:$f"; done`, arch))
		for _, line := range strings.Split(strings.TrimSpace(string(out)), "\n") {
			okStr, name, found := strings.Cut(strings.TrimSpace(line), ":")
			if !found {
				continue
			}
			checks = append(checks, platform.Check{
				Name: "artifact " + name,
				OK:   okStr == "1",
				Fix:  "sandboxd install --artifacts _out",
			})
		}
	}
	ep, _, _ := winwsl.LocalConnection(cfg.DataRoot)
	if ep == "" {
		ep = endpointURLFromConfig(cfg)
	}
	up, conflict := probeSandboxdHTTP(ep)
	detail := ep
	fix := "start the daemon: sandboxd serve"
	if !up && conflict {
		detail = ep + " (port occupied on Windows by another application)"
		fix = "free the port on Windows or delete " + config.Path(cfg.DataRoot) + " to use default " + winwsl.DefaultTCPAddr
	}
	checks = append(checks, platform.Check{
		Name:   "daemon endpoint",
		OK:     up,
		Detail: detail,
		Fix:    fix,
	})
	return checks
}

func setupWSLCmd() *cobra.Command {
	return &cobra.Command{
		Use:   "setup-wsl",
		Short: "Install Firecracker, nftables, and iproute2 inside your WSL2 Linux distro",
		RunE: func(cmd *cobra.Command, _ []string) error {
			cfg, err := loadConfig()
			if err != nil {
				return err
			}
			ctx, cancel := context.WithTimeout(context.Background(), 10*time.Minute)
			defer cancel()
			distro, err := winwsl.ResolveDistro(ctx, cfg.DataRoot)
			if err != nil {
				return err
			}
			fmt.Printf("Provisioning WSL2 distro %q...\n", distro)
			if err := runSetupWSL(ctx, distro); err != nil {
				return err
			}
			fmt.Println("WSL2 Firecracker prerequisites ready. Next: build images & run `sandboxd install --artifacts _out`.")
			return nil
		},
	}
}
