package guestv1

import (
	"testing"

	"google.golang.org/protobuf/reflect/protoregistry"
	"google.golang.org/protobuf/types/descriptorpb"
)

func TestFileDescriptorValid(t *testing.T) {
	fd, err := protoregistry.GlobalFiles.FindFileByPath("guest/v1/guest.proto")
	if err != nil {
		t.Fatalf("FindFileByPath failed: %v", err)
	}
	opts, ok := fd.Options().(*descriptorpb.FileOptions)
	if !ok || opts.GetGoPackage() != "github.com/codewithevilxd/kagex/internal/proto/gen/guest/v1;guestv1" {
		t.Fatalf("unexpected go_package option: %v", opts.GetGoPackage())
	}
}
