// Package docs holds architectural documentation and embeds the HTTP API
// OpenAPI specification served at /v1/openapi.yaml.
package docs

import _ "embed"

//go:embed openapi.yaml
var OpenAPI []byte
