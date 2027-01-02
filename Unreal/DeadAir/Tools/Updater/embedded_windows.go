//go:build offlinepatch

package main

import _ "embed"

// Only present in the portable offline updater built by release_updates.py.
//
//go:embed patch.zip
var patchBytes []byte

func init() { bundledPatch = patchBytes }
