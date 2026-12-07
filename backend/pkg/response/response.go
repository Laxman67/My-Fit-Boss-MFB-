package response

import (
	"errors"
	"io"
	"net/http"

	"github.com/gin-gonic/gin"
)

type errBody struct {
	Error string `json:"error"`
}

func JSON(c *gin.Context, status int, v any) {
	c.JSON(status, v)
}

func Error(c *gin.Context, status int, msg string) { JSON(c, status, errBody{Error: msg}) }

func ServerError(c *gin.Context) { Error(c, http.StatusInternalServerError, "internal error") }

// Decode reads a bounded JSON body. It writes the error response itself and returns false on failure.
func Decode(c *gin.Context, dst any) bool {
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, 1<<20)
	if err := c.ShouldBindJSON(dst); err != nil {
		if errors.Is(err, io.EOF) {
			Error(c, http.StatusBadRequest, "empty body")
		} else {
			Error(c, http.StatusBadRequest, "invalid JSON body")
		}
		return false
	}
	return true
}
