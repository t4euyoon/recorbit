//go:build !release

package api

import (
	"github.com/gofiber/fiber/v2"
)

// RegisterStaticRoutes does nothing in dev mode (no -tags release).
// Static files are expected to be served by Vite dev server with HMR.
func RegisterStaticRoutes(app *fiber.App) {
	// Optional: add a placeholder for root to avoid empty page if someone hits the backend directly
	app.Get("/", func(c *fiber.Ctx) error {
		return c.SendString("Recorbit API Server (Development Mode)\nFrontend should be accessed via Vite Dev Server (usually port 5173).")
	})
}
