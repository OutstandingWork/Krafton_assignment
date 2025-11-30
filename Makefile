.PHONY: help run build clean dev serve

help:
	@echo "CoinClipers - Multiplayer Coin Collection Game"
	@echo ""
	@echo "Available commands:"
	@echo "  make run       - Start development server (Go + static client)"
	@echo "  make build     - Build server binary"
	@echo "  make dev       - Run server in development mode"
	@echo "  make clean     - Remove temporary files and binaries"
	@echo "  make help      - Show this help message"

run: build
	@echo "Starting server on http://localhost:8080"
	cd server && ./main

build:
	@echo "Building server..."
	cd server && go build -o main .

dev:
	@echo "Starting development server..."
	cd server && go run .

clean:
	@echo "Cleaning temporary files..."
	rm -rf server/tmp
	rm -f server/main