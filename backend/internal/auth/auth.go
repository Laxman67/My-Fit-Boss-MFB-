package auth

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
	"go.mongodb.org/mongo-driver/mongo"
	"golang.org/x/crypto/bcrypt"

	"github.com/myfitboss/api/internal/store"
	"github.com/myfitboss/api/internal/users"
	"github.com/myfitboss/api/pkg/response"
	"github.com/myfitboss/api/pkg/validator"
)

type refreshToken struct {
	ID        primitive.ObjectID `bson:"_id"`
	UserID    primitive.ObjectID `bson:"userId"`
	Hash      string             `bson:"hash"`
	ExpiresAt time.Time          `bson:"expiresAt"`
}

type Handler struct {
	Users      store.Repo[users.User]
	Tokens     store.Repo[refreshToken]
	Secret     []byte
	AccessTTL  time.Duration
	RefreshTTL time.Duration
}

func New(db *mongo.Database, secret []byte, access, refresh time.Duration) Handler {
	return Handler{
		Users:  store.Repo[users.User]{C: db.Collection("users")},
		Tokens: store.Repo[refreshToken]{C: db.Collection("refresh_tokens")},
		Secret: secret, AccessTTL: access, RefreshTTL: refresh,
	}
}

func (h Handler) Register(r *gin.RouterGroup, limiter gin.HandlerFunc) {
	g := r.Group("")
	g.Use(limiter)
	{
		g.POST("/auth/register", h.register)
		g.POST("/auth/login", h.login)
		g.POST("/auth/refresh", h.refresh)
		g.POST("/auth/logout", h.logout)
	}
}

type tokenResponse struct {
	AccessToken  string      `json:"accessToken"`
	RefreshToken string      `json:"refreshToken"`
	User         *users.User `json:"user"`
}

func hashToken(t string) string {
	s := sha256.Sum256([]byte(t))
	return hex.EncodeToString(s[:])
}

func (h Handler) issue(c *gin.Context, u *users.User, status int) {
	now := time.Now()
	claims := jwt.RegisteredClaims{Subject: u.ID.Hex(), IssuedAt: jwt.NewNumericDate(now),
		ExpiresAt: jwt.NewNumericDate(now.Add(h.AccessTTL))}
	access, err := jwt.NewWithClaims(jwt.SigningMethodHS256, claims).SignedString(h.Secret)
	if err != nil {
		response.ServerError(c)
		return
	}
	raw := make([]byte, 32)
	if _, err := rand.Read(raw); err != nil {
		response.ServerError(c)
		return
	}
	refresh := base64.RawURLEncoding.EncodeToString(raw)
	rt := refreshToken{ID: primitive.NewObjectID(), UserID: u.ID, Hash: hashToken(refresh), ExpiresAt: now.Add(h.RefreshTTL)}
	if err := h.Tokens.Insert(c.Request.Context(), &rt); err != nil {
		response.ServerError(c)
		return
	}
	response.JSON(c, status, tokenResponse{AccessToken: access, RefreshToken: refresh, User: u})
}

type registerReq struct {
	Email        string  `json:"email"`
	Password     string  `json:"password"`
	Name         string  `json:"name"`
	Sex          string  `json:"sex"`
	Age          int     `json:"age"`
	HeightCm     float64 `json:"heightCm"`
	WeightKg     float64 `json:"weightKg"`
	FitnessLevel string  `json:"fitnessLevel"`
}

func (q registerReq) validate() validator.Errors {
	var e validator.Errors
	e.Check(validator.Email(q.Email), "invalid email")
	e.Check(len(q.Password) >= 8 && len(q.Password) <= 72, "password must be 8-72 characters")
	e.Check(len(q.Name) >= 1 && len(q.Name) <= 80, "name is required")
	e.Check(validator.OneOf(q.Sex, "male", "female"), "sex must be male or female")
	e.Check(q.Age >= 13 && q.Age <= 100, "age must be 13-100")
	e.Check(validator.Between(q.HeightCm, 80, 250), "heightCm must be 80-250")
	e.Check(validator.Between(q.WeightKg, 25, 400), "weightKg must be 25-400")
	e.Check(validator.OneOf(q.FitnessLevel, users.Levels...), "invalid fitnessLevel")
	return e
}

func (h Handler) register(c *gin.Context) {
	var q registerReq
	if !response.Decode(c, &q) {
		return
	}
	q.Email = strings.ToLower(strings.TrimSpace(q.Email))
	if e := q.validate(); !e.OK() {
		response.Error(c, 400, e.Message())
		return
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(q.Password), 12)
	if err != nil {
		response.ServerError(c)
		return
	}
	u := users.User{ID: primitive.NewObjectID(), Email: q.Email, PasswordHash: string(hash), Name: q.Name,
		Sex: q.Sex, Age: q.Age, HeightCm: q.HeightCm, WeightKg: q.WeightKg, FitnessLevel: q.FitnessLevel,
		Goal: "general", Split: "full_body", DaysPerWeek: 3, CreatedAt: time.Now().UTC()}
	u.Targets = users.SuggestTargets(u)
	if err := h.Users.Insert(c.Request.Context(), &u); err != nil {
		if mongo.IsDuplicateKeyError(err) {
			response.Error(c, http.StatusConflict, "email already registered")
			return
		}
		response.ServerError(c)
		return
	}
	h.issue(c, &u, http.StatusCreated)
}

func (h Handler) login(c *gin.Context) {
	var q struct{ Email, Password string }
	if !response.Decode(c, &q) {
		return
	}
	u, err := h.Users.FindOne(c.Request.Context(), bson.M{"email": strings.ToLower(strings.TrimSpace(q.Email))})
	if err != nil {
		response.ServerError(c)
		return
	}
	// Same response for unknown email and wrong password.
	if u == nil || bcrypt.CompareHashAndPassword([]byte(u.PasswordHash), []byte(q.Password)) != nil {
		response.Error(c, http.StatusUnauthorized, "invalid email or password")
		return
	}
	h.issue(c, u, 200)
}

type refreshReq struct {
	RefreshToken string `json:"refreshToken"`
}

// refresh rotates: the presented token is consumed and a new pair is issued.
func (h Handler) refresh(c *gin.Context) {
	var q refreshReq
	if !response.Decode(c, &q) {
		return
	}
	var rt refreshToken
	err := h.Tokens.C.FindOneAndDelete(c.Request.Context(), bson.M{"hash": hashToken(q.RefreshToken)}).Decode(&rt)
	if err != nil || time.Now().After(rt.ExpiresAt) {
		response.Error(c, http.StatusUnauthorized, "invalid refresh token")
		return
	}
	u, err := h.Users.FindOne(c.Request.Context(), bson.M{"_id": rt.UserID})
	if err != nil || u == nil {
		response.Error(c, http.StatusUnauthorized, "invalid refresh token")
		return
	}
	h.issue(c, u, 200)
}

func (h Handler) logout(c *gin.Context) {
	var q refreshReq
	if response.Decode(c, &q) {
		_, _ = h.Tokens.DeleteOne(c.Request.Context(), bson.M{"hash": hashToken(q.RefreshToken)})
		c.Status(http.StatusNoContent)
	}
}
