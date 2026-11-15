// Database Access Gateway: cổng duy nhất cho AI Service truy cập CSDL.
package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/gin-gonic/gin"

	"masm/backend/internal/dbgateway"
	"masm/backend/internal/probe"
)

func main() {
	if probe.Requested(os.Args) {
		os.Exit(probe.Run(probe.PortFromEnv("GATEWAY_PORT", "8090")))
	}
	primary := os.Getenv("DATABASE_URL")
	if primary == "" {
		log.Fatal("thiếu DATABASE_URL (Primary DB)")
	}
	services, err := dbgateway.ParseServices(os.Getenv("GATEWAY_SERVICES"))
	if err != nil {
		log.Fatal(err)
	}
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	db, err := dbgateway.Open(ctx, primary, os.Getenv("BACKUP_DATABASE_URL"))
	if err != nil {
		log.Fatalf("CSDL: %v", err)
	}
	defer db.Close()
	if os.Getenv("BACKUP_DATABASE_URL") == "" {
		log.Println("CẢNH BÁO: chưa đặt BACKUP_DATABASE_URL, không có đọc dự phòng khi Primary lỗi.")
	}
	if os.Getenv("GIN_MODE") == "" {
		gin.SetMode(gin.ReleaseMode)
	}
	gw := dbgateway.NewServer(db, services)
	go gw.RunAudit(ctx)

	port := os.Getenv("GATEWAY_PORT")
	if port == "" {
		port = "8090"
	}
	srv := &http.Server{Addr: ":" + port, Handler: gw.Router(), ReadHeaderTimeout: 10 * time.Second, ReadTimeout: 30 * time.Second, WriteTimeout: 30 * time.Second}
	go func() {
		log.Printf("Database Access Gateway lắng nghe :%s (%d dịch vụ)", port, len(services))
		if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatal(err)
		}
	}()
	<-ctx.Done()
	sctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	_ = srv.Shutdown(sctx)
}