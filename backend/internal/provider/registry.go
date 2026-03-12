package provider

import (
	"fmt"
	"sync"
)

// Global provider registry
var (
	mu        sync.RWMutex
	providers = make(map[string]Provider)
)

// Register adds a provider to the global registry.
// Should be called during app initialization (e.g., in main.go).
// Panics if a provider with the same name is already registered.
func Register(p Provider) {
	mu.Lock()
	defer mu.Unlock()
	name := p.GetName()
	if _, exists := providers[name]; exists {
		panic(fmt.Sprintf("provider already registered: %s", name))
	}
	providers[name] = p
}

// Get returns the provider for the given platform name.
// Returns nil if no provider is registered for that name.
func Get(name string) Provider {
	mu.RLock()
	defer mu.RUnlock()
	return providers[name]
}

// List returns the names of all registered providers.
func List() []string {
	mu.RLock()
	defer mu.RUnlock()
	names := make([]string, 0, len(providers))
	for name := range providers {
		names = append(names, name)
	}
	return names
}

// ListMetadata returns the full metadata for all registered providers.
// Used by GET /api/providers for dynamic frontend rendering.
func ListMetadata() []ProviderMetadata {
	mu.RLock()
	defer mu.RUnlock()
	metas := make([]ProviderMetadata, 0, len(providers))
	for _, p := range providers {
		metas = append(metas, p.GetMetadata())
	}
	return metas
}
