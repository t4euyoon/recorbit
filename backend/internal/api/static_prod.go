//go:build release

package api

import (
	"embed"
	"io/fs"
	"log"
	"net/http"
	"strings"

	"github.com/gofiber/fiber/v2"
	"github.com/gofiber/fiber/v2/middleware/filesystem"
)

//go:embed dist/*
var embeddedFrontend embed.FS

// RegisterStaticRoutes serves the embedded React frontend in release mode.
func RegisterStaticRoutes(app *fiber.App) {
	distFS, err := fs.Sub(embeddedFrontend, "dist")
	if err != nil {
		log.Fatalf("Fatal: Failed to access embedded dist folder: %v", err)
	}

	// Serve static assets
	app.Use("/", filesystem.New(filesystem.Config{
		Root:   http.FS(distFS),
		Browse: false,
		Index:  "index.html",
	}))

	// SPA Fallback: Serve index.html for non-API routes
	app.Get("/*", func(c *fiber.Ctx) error {
		path := c.Path()
		// Do not handle /api routes here, let them fall through to 404 handler
		if strings.HasPrefix(path, "/api/") {
			return c.Next()
		}

		// Read index.html from embedded FS
		index, err := distFS.Open("index.html")
		if err != nil {
			return c.Status(fiber.StatusInternalServerError).SendString("index.html not found in embedded FS")
		}
		defer index.Close()

		stat, _ := index.Stat()
		return c.SendStream(index, int(stat.Size()))
	})
}
