package validator

import (
	"net/mail"
	"strings"
	"time"
)

type Errors []string

func (e *Errors) Check(ok bool, msg string) {
	if !ok {
		*e = append(*e, msg)
	}
}
func (e Errors) OK() bool        { return len(e) == 0 }
func (e Errors) Message() string { return strings.Join(e, "; ") }

func Email(s string) bool {
	a, err := mail.ParseAddress(s)
	return err == nil && a.Address == s
}

func Date(s string) bool {
	_, err := time.Parse("2006-01-02", s)
	return err == nil
}

func Between(v, lo, hi float64) bool { return v >= lo && v <= hi }

func OneOf(s string, options ...string) bool {
	for _, o := range options {
		if s == o {
			return true
		}
	}
	return false
}
