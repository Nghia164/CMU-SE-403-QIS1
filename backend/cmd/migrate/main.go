// migrate chạy các migration trên một hay nhiều CSDL: migrate <url> [<url>...].
// Dùng để dựng schema cho Backup DB trước khi bật replication (replication không sao chép DDL).
package main

import (
	"context"
	"fmt"
	"log"
	"os"

	"masm/backend/internal/store"
	"masm/backend/migrations"
)

func main() {
	if len(os.Args) < 2 {
		fmt.Fprintln(os.Stderr, "dùng: migrate <database-url> [<database-url>...]")
		os.Exit(2)
	}
	for _, url := range os.Args[1:] {
		pg, err := store.NewPostgres(context.Background(), url, migrations.FS)
		if err != nil {
			log.Fatalf("migrate: %v", err)
		}
		pg.Close()
	}
	log.Println("xong")
}