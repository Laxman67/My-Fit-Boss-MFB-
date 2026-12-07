package music

import "testing"

func TestValidTrack(t *testing.T) {
	cases := []struct {
		t  Track
		ok bool
	}{
		{Track{Title: "a", Source: "url", URL: "https://example.com/a.mp3"}, true},
		{Track{Title: "a", Source: "url", URL: "http://example.com/a.mp3"}, false},
		{Track{Title: "a", Source: "url", URL: "javascript:alert(1)"}, false},
		{Track{Title: "a", Source: "local", LocalKey: "k1"}, true},
		{Track{Title: "a", Source: "local"}, false},
		{Track{Title: "", Source: "local", LocalKey: "k"}, false},
		{Track{Title: "a", Source: "other"}, false},
	}
	for i, c := range cases {
		if ValidTrack(c.t).OK() != c.ok {
			t.Fatalf("case %d wrong", i)
		}
	}
}
