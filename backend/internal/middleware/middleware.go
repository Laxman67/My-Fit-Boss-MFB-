package middleware

import (
	"context"
	"log/slog"
	"net"
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
	"go.mongodb.org/mongo-driver/bson/primitive"

	"github.com/myfitboss/api/pkg/response"
)

type ctxKey struct{}

func UserID(ctx context.Context) primitive.ObjectID {
	id, _ := ctx.Value(ctxKey{}).(primitive.ObjectID)
	return id
}

// ParamOID parses a URL param as an ObjectID, writing a 400 on failure.
func ParamOID(c *gin.Context, name string) (primitive.ObjectID, bool) {
	id, err := primitive.ObjectIDFromHex(c.Param(name))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "invalid id")
		return id, false
	}
	return id, true
}

func Auth(secret []byte) gin.HandlerFunc {
	return func(c *gin.Context) {
		h := c.GetHeader("Authorization")
		tok := strings.TrimPrefix(h, "Bearer ")
		if h == "" || tok == h {
			response.Error(c, http.StatusUnauthorized, "missing bearer token")
			c.Abort()
			return
		}
		claims := &jwt.RegisteredClaims{}
		t, err := jwt.ParseWithClaims(tok, claims, func(*jwt.Token) (any, error) { return secret, nil },
			jwt.WithValidMethods([]string{"HS256"}))
		if err != nil || !t.Valid {
			response.Error(c, http.StatusUnauthorized, "invalid or expired token")
			c.Abort()
			return
		}
		id, err := primitive.ObjectIDFromHex(claims.Subject)
		if err != nil {
			response.Error(c, http.StatusUnauthorized, "invalid token subject")
			c.Abort()
			return
		}
		ctx := context.WithValue(c.Request.Context(), ctxKey{}, id)
		c.Request = c.Request.WithContext(ctx)
		c.Next()
	}
}

func CORS(origins []string) gin.HandlerFunc {
	allowed := map[string]bool{}
	for _, o := range origins {
		allowed[strings.TrimSpace(o)] = true
	}
	return func(c *gin.Context) {
		if o := c.GetHeader("Origin"); o != "" && allowed[o] {
			c.Header("Access-Control-Allow-Origin", o)
			c.Header("Vary", "Origin")
			c.Header("Access-Control-Allow-Headers", "Authorization, Content-Type")
			c.Header("Access-Control-Allow-Methods", "GET, POST, PATCH, PUT, DELETE, OPTIONS")
		}
		if c.Request.Method == http.MethodOptions {
			c.AbortWithStatus(http.StatusNoContent)
			return
		}
		c.Next()
	}
}

func SecureHeaders() gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Header("X-Content-Type-Options", "nosniff")
		c.Header("Referrer-Policy", "no-referrer")
		c.Header("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
		c.Next()
	}
}

func RequestLogger(log *slog.Logger) gin.HandlerFunc {
	return func(c *gin.Context) {
		start := time.Now()
		c.Next()
		latency := time.Since(start)
		log.Info("request",
			"method", c.Request.Method,
			"path", c.Request.URL.Path,
			"status", c.Writer.Status(),
			"latency", latency.String(),
			"latency_seconds", latency.Seconds(),
		)
	}
}

// RateLimit is a fixed-window per-IP limiter (in-memory; use a shared store when running several replicas).
func RateLimit(limit int, window time.Duration) gin.HandlerFunc {
	type entry struct {
		n     int
		reset time.Time
	}
	var mu sync.Mutex
	hits := map[string]*entry{}
	return func(c *gin.Context) {
		ip, _, err := net.SplitHostPort(c.Request.RemoteAddr)
		if err != nil {
			ip = c.Request.RemoteAddr
		}
		// prefer gin's client IP which respects trusted proxies config
		if cip := c.ClientIP(); cip != "" {
			ip = cip
		}
		now := time.Now()
		mu.Lock()
		e := hits[ip]
		if e == nil || now.After(e.reset) {
			e = &entry{reset: now.Add(window)}
			hits[ip] = e
		}
		e.n++
		over := e.n > limit
		if len(hits) > 10000 {
			for k, v := range hits {
				if now.After(v.reset) {
					delete(hits, k)
				}
			}
		}
		mu.Unlock()
		if over {
			response.Error(c, http.StatusTooManyRequests, "rate limit exceeded")
			c.Abort()
			return
		}
		c.Next()
	}
}
