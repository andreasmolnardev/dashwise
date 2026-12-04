package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"os/signal"
	"runtime"
	"syscall"
	"time"

	"github.com/andreasmolnardev/dashwise/apps/backend/internal/app"
	"github.com/andreasmolnardev/dashwise/apps/backend/internal/config"
)

func main() {
	cfg := config.Load()
	logger := slog.New(slog.NewTextHandler(os.Stdout, &slog.HandlerOptions{Level: cfg.LogLevel}))
	application, err := app.New(context.Background(), cfg, logger)
	if err != nil {
		logger.Error("initialize Dashwise backend", "error", err)
		os.Exit(1)
	}

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	errCh := make(chan error, 1)
	go func() {
		logger.Info("starting Dashwise Go backend", "address", cfg.Address, "data_dir", cfg.DataDir)
		if token := application.DevelopmentLoginToken(); token != "" {
			loginURL := "http://localhost:5173/auth/login?loginToken=" + url.QueryEscape(token)
			logger.Info("development login", "url", loginURL)
			go func() {
				time.Sleep(time.Second)
				openBrowser(loginURL, logger)
			}()
		}
		errCh <- application.ListenAndServe()
	}()

	select {
	case err := <-errCh:
		if err != nil && !errors.Is(err, http.ErrServerClosed) {
			logger.Error("backend stopped", "error", err)
			os.Exit(1)
		}
	case <-ctx.Done():
		shutdownCtx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
		defer cancel()
		if err := application.Shutdown(shutdownCtx); err != nil {
			logger.Error("graceful shutdown failed", "error", err)
			os.Exit(1)
		}
	}
}

func openBrowser(target string, logger *slog.Logger) {
	var command string
	var args []string
	switch runtime.GOOS {
	case "darwin":
		command, args = "open", []string{target}
	case "linux":
		command, args = "xdg-open", []string{target}
	case "windows":
		command, args = "rundll32", []string{"url.dll,FileProtocolHandler", target}
	default:
		return
	}
	if _, err := exec.LookPath(command); err != nil {
		logger.Debug("no browser launcher available for development login", "error", err)
		return
	}
	process := exec.Command(command, args...)
	if err := process.Start(); err != nil {
		logger.Warn("could not open development login in browser", "error", err)
		return
	}
	go func() { _ = process.Wait() }()
}
