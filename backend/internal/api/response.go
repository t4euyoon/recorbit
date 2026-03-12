package api

import (
	"fmt"
	"strconv"

	"github.com/gofiber/fiber/v2"
)

// respondError는 표준화된 에러 JSON 응답을 반환한다.
// 모든 핸들러에서 동일한 { "error": "..." } 형식을 보장.
func respondError(c *fiber.Ctx, status int, msg string) error {
	return c.Status(status).JSON(fiber.Map{"error": msg})
}

// respondErrorf는 포맷 문자열을 지원하는 에러 응답을 반환한다.
func respondErrorf(c *fiber.Ctx, status int, format string, args ...interface{}) error {
	return c.Status(status).JSON(fiber.Map{"error": fmt.Sprintf(format, args...)})
}

// parseID는 URL 파라미터에서 uint ID를 파싱한다.
// 실패 시 400 에러 응답을 반환.
func parseID(c *fiber.Ctx, param string) (uint, error) {
	n, err := strconv.ParseUint(c.Params(param), 10, 32)
	if err != nil {
		return 0, err
	}
	return uint(n), nil
}
