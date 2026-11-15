package scan

import (
	"bytes"
	"context"
	"encoding/binary"
	"io"
	"net"
	"strings"
	"testing"
	"time"
)

// fakeClamd là máy chủ TCP nói đúng giao thức INSTREAM: đọc "zINSTREAM\0", các khối có tiền tố độ dài, rồi trả kết quả.
func fakeClamd(t *testing.T, reply func(data []byte) string) (addr string, received func() []byte) {
	t.Helper()
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { ln.Close() })
	got := make(chan []byte, 1)
	go func() {
		conn, err := ln.Accept()
		if err != nil {
			return
		}
		defer conn.Close()
		cmd := make([]byte, 10)
		if _, err := io.ReadFull(conn, cmd); err != nil || string(cmd) != "zINSTREAM\x00" {
			return
		}
		var all bytes.Buffer
		for {
			var hdr [4]byte
			if _, err := io.ReadFull(conn, hdr[:]); err != nil {
				return
			}
			n := binary.BigEndian.Uint32(hdr[:])
			if n == 0 {
				break
			}
			if _, err := io.CopyN(&all, conn, int64(n)); err != nil {
				return
			}
		}
		got <- all.Bytes()
		conn.Write([]byte(reply(all.Bytes()) + "\x00"))
	}()
	return ln.Addr().String(), func() []byte {
		select {
		case b := <-got:
			return b
		case <-time.After(2 * time.Second):
			return nil
		}
	}
}

func TestClamAVCleanFile(t *testing.T) {
	addr, rx := fakeClamd(t, func([]byte) string { return "stream: OK" })
	data := bytes.Repeat([]byte("a"), 200_000) // nhiều khối 64 KiB
	r, err := ClamAV{Addr: addr}.Scan(context.Background(), data)
	if err != nil || r.Infected {
		t.Fatalf("%+v %v", r, err)
	}
	if !bytes.Equal(rx(), data) {
		t.Fatal("clamd nhận dữ liệu không đúng")
	}
}

func TestClamAVInfectedFile(t *testing.T) {
	addr, _ := fakeClamd(t, func(d []byte) string {
		if strings.Contains(string(d), "EICAR") {
			return "stream: Eicar-Test-Signature FOUND"
		}
		return "stream: OK"
	})
	r, err := ClamAV{Addr: addr}.Scan(context.Background(), []byte("xxEICARxx"))
	if err != nil || !r.Infected || r.Signature != "Eicar-Test-Signature" {
		t.Fatalf("%+v %v", r, err)
	}
}

func TestClamAVErrorsAreErrorsNotClean(t *testing.T) {
	addr, _ := fakeClamd(t, func([]byte) string { return "INSTREAM size limit exceeded. ERROR" })
	if r, err := (ClamAV{Addr: addr}).Scan(context.Background(), []byte("x")); err == nil || r.Infected {
		t.Fatalf("lỗi của clamd phải là lỗi, không được coi là sạch: %+v %v", r, err)
	}
	if _, err := (ClamAV{Addr: "127.0.0.1:1", Timeout: time.Second}).Scan(context.Background(), []byte("x")); err == nil {
		t.Fatal("không kết nối được phải là lỗi")
	}
}

func TestNopNeverFlags(t *testing.T) {
	if r, err := (Nop{}).Scan(context.Background(), []byte("EICAR")); err != nil || r.Infected {
		t.Fatal("Nop không quét")
	}
}
