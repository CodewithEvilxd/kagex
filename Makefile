SHELL := /bin/bash
VERSION ?= $(shell git describe --tags --always --dirty 2>/dev/null || echo dev)
GOARCH_HOST := $(shell go env GOARCH)
LDFLAGS := -s -w -X github.com/codewithevilxd/kagex/internal/version.Version=$(VERSION)
AGENT_LDFLAGS := -s -w -X github.com/codewithevilxd/kagex/internal/guest/server.Version=$(VERSION)
OUT := _out
BIN := $(OUT)/bin

.PHONY: all help build build-darwin build-linux build-windows agent sign proto sqlc lint test test-linux e2e-darwin images kernel rootfs web-lint web-build verify clean install-dev

all: build

## Show available make targets.
help:
	@echo "Kagex build targets:"
	@grep -E '^## ' -A1 $(MAKEFILE_LIST) | awk '/^## /{desc=substr($$0,4); next} /^[a-zA-Z0-9_-]+:/{split($$1,t,":"); printf "  %-14s %s\n", t[1], desc}'

# --- Build -------------------------------------------------------------------

## Guest agent: static Linux binary for both arches.
agent:
	GOOS=linux GOARCH=arm64 CGO_ENABLED=0 go build -trimpath -ldflags '$(AGENT_LDFLAGS)' -o $(BIN)/sandbox-agent-linux-arm64 ./cmd/sandbox-agent
	GOOS=linux GOARCH=amd64 CGO_ENABLED=0 go build -trimpath -ldflags '$(AGENT_LDFLAGS)' -o $(BIN)/sandbox-agent-linux-amd64 ./cmd/sandbox-agent

## Host binaries for this Mac (cgo for Virtualization.framework), then sign.
build-darwin: agent
	CGO_ENABLED=1 go build -trimpath -ldflags '$(LDFLAGS)' -o $(BIN)/sandboxd ./cmd/sandboxd
	go build -trimpath -ldflags '$(LDFLAGS)' -o $(BIN)/sandboxctl ./cmd/sandboxctl
	go build -trimpath -ldflags '$(LDFLAGS)' -o $(BIN)/sandbox-mcp ./cmd/sandbox-mcp
	$(MAKE) sign

## Static Linux host binaries (Firecracker backend).
build-linux: agent
	for a in arm64 amd64; do \
	  for c in sandboxd sandboxctl sandbox-mcp; do \
	    GOOS=linux GOARCH=$$a CGO_ENABLED=0 go build -trimpath -ldflags '$(LDFLAGS)' -o $(BIN)/linux-$$a/$$c ./cmd/$$c || exit 1; \
	  done; \
	done

## Cross-compiled Windows binaries (CLI, MCP, supervisor) + Linux WSL2 Firecracker binaries.
build-windows: agent build-linux
	for a in amd64 arm64; do \
	  for c in sandboxd sandboxctl sandbox-mcp; do \
	    GOOS=windows GOARCH=$$a CGO_ENABLED=0 go build -trimpath -ldflags '$(LDFLAGS)' -o $(BIN)/windows-$$a/$$c.exe ./cmd/$$c || exit 1; \
	  done; \
	done

## Build all host and guest binaries for the current OS.
build:
ifeq ($(shell uname -s),Darwin)
	$(MAKE) build-darwin
else
	$(MAKE) agent
	CGO_ENABLED=0 go build -trimpath -ldflags '$(LDFLAGS)' -o $(BIN)/sandboxd ./cmd/sandboxd
	CGO_ENABLED=0 go build -trimpath -ldflags '$(LDFLAGS)' -o $(BIN)/sandboxctl ./cmd/sandboxctl
	CGO_ENABLED=0 go build -trimpath -ldflags '$(LDFLAGS)' -o $(BIN)/sandbox-mcp ./cmd/sandbox-mcp
endif

## Ad-hoc sign sandboxd with the virtualization entitlement (required by macOS).
sign:
	codesign --force --entitlements infra/vz.entitlements -s - $(BIN)/sandboxd

## Copy kernel + rootfs into the daemon data root and register the base template.
install-dev: build-darwin
	$(BIN)/sandboxd install --artifacts $(OUT)

## Remove built binaries in _out/bin.
clean:
	rm -rf $(BIN)

# --- Codegen & Images --------------------------------------------------------

## Regenerate gRPC and protobuf Go code from internal/proto.
proto:
	cd internal/proto && BUF_CACHE_DIR=../../_out/cache/buf buf generate

## Regenerate sqlc database bindings in internal/store/db.
sqlc:
	sqlc generate -f internal/store/sqlc.yaml

## Guest kernel (Kata prebuilt, sha256 pinned) + base rootfs (built in Docker).
images: kernel rootfs

## Download and sha256-verify the guest Linux kernel into _out/images.
kernel:
	./infra/scripts/fetch-kernel.sh

## Build the Ubuntu 24.04 base ext4 rootfs image into _out/images.
rootfs:
	./infra/scripts/build-rootfs.sh

# --- Verification ------------------------------------------------------------

## Run go vet across host, Linux (arm64 & amd64), and Windows (amd64 & arm64), plus gofmt.
lint:
	go vet ./...
	GOOS=linux GOARCH=arm64 CGO_ENABLED=0 go vet ./...
	GOOS=linux GOARCH=amd64 CGO_ENABLED=0 go vet ./...
	GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go vet ./...
	GOOS=windows GOARCH=arm64 CGO_ENABLED=0 go vet ./...
	test -z "$$(gofmt -l . | grep -v '^_out/')"

## Run Go unit tests.
test:
	go test ./...

## Linux-only guest/host unit tests, run inside a Linux container.
test-linux:
	GOOS=linux GOARCH=arm64 CGO_ENABLED=0 go test -c -o $(OUT)/bin/proc.test ./internal/guest/proc
	docker run --rm -v $(PWD)/$(OUT)/bin:/x:ro ubuntu:24.04 /x/proc.test -test.v

## Real microVM tests on this Mac (needs `make images`).
e2e-darwin: build-darwin
	SANDBOXD_E2E=1 go test -count=1 -v -timeout 15m ./test/e2e/...

## Lint and typecheck the Next.js website in web/.
web-lint:
	cd web && bun run lint && bunx next typegen && bunx tsc --noEmit

## Build the Next.js production bundle in web/.
web-build:
	cd web && bun run build

## Run full Go lint, Go tests, and web lint checks.
verify: lint test web-lint
