# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

CoinClipers is a real-time multiplayer coin collection game built to demonstrate server-authoritative networking with simulated latency. The project consists of a Go WebSocket server and a vanilla JavaScript client using Three.js for 3D rendering.

**Key Architecture:**
- **Server (Go)**: Authoritative game server handling physics, collisions, scoring, and game state synchronization
- **Client (Vanilla JS + Three.js)**: Browser-based 3D game client with client-side prediction and interpolation
- **Networking**: WebSocket-based communication with configurable artificial latency (0-500ms)

## Development Commands

### Running the Game
```bash
make run          # Start the Go server on :8080 and serve static client files
```

Then open http://localhost:8080 in multiple browser tabs to test multiplayer.

### Go Server Development
```bash
cd server
go run main.go                # Run server directly
go build -o main main.go      # Build binary
```

### Cleanup
```bash
make clean        # Remove temporary files in server/tmp/
```

## Configuration

All game parameters are centralized in `config.yaml` including:
- Game duration, tick rate, player limits
- Player speed, powerup effects
- Coin/powerup spawn rates and collection distances
- Network settings (lag simulation, interpolation buffer)
- Rendering and lighting parameters

When modifying game behavior, check `config.yaml` first before hardcoding values.

## Network Architecture

### Server Authority Model
- Server is the **single source of truth** for all game state
- Clients send **input only** (dx, dz movement deltas)
- Server validates all movement, collisions, and scoring
- Server broadcasts state updates at 50ms intervals (20Hz)

### Latency Handling
- **Artificial lag** is configurable via the client UI (0-500ms)
- Lag is applied in `client/js/network.js` using setTimeout on both incoming and outgoing messages
- Client implements **interpolation** with 100ms offset (INTERPOLATION_OFFSET constant)
- Server removed server-side lag (LagMS=0) - latency is purely client-side simulation

### Client-Side Prediction & Interpolation
The client maintains a **state buffer** to smooth out delayed server updates:
- Incoming server states are buffered with timestamps
- Client renders at `current_time - INTERPOLATION_OFFSET`
- Local player uses **client-side prediction** (immediate movement response)
- Server corrections are applied when position diverges beyond thresholds

## Code Structure

### Server (`server/main.go`)
- **Session management**: Multiple concurrent game sessions
- **Game loop**: 1-second tick for spawning coins/powerups and updating powerup effects
- **Broadcast loop**: 50ms tick for sending world state to all clients
- **State machine**: waiting → countdown → playing → finished
- **Collision detection**: Server-side validation for coins, powerups, and obstacles

Key constants in server code (some overridden by config.yaml):
- `TickRate`: 50ms (20Hz broadcast rate)
- `MAP_SIZE`: 60x60 tile grid
- `GameDuration`: 1 minute (configurable in config.yaml)
- `MaxPlayers`: 4
- `MaxCoins`: 150

### Client Structure

**`client/js/game.js`** (main game logic):
- Three.js scene setup with orthographic camera
- Player, coin, and powerup entity management
- Interpolation and client-side prediction
- UI state management (menu, lobby, game, game-over)
- Day/night mode toggle

**`client/js/network.js`** (WebSocket wrapper):
- Handles connection, message sending/receiving
- Applies configurable artificial latency
- Exposes simple API: `sendInput()`, `close()`

**`client/js/assets.js`** (AssetManager):
- Material definitions for all game objects
- Procedural mesh generation (terrain, players, coins, powerups)
- Decorative elements (birds, trees, lily pads)
- Particle effects and trails

**`client/index.html`**:
- UI screens: menu, settings, lobby, game HUD, game-over
- Imports Three.js via importmap (unpkg CDN)

## Key Implementation Details

### Player Movement
- Clients send normalized direction vectors (dx, dz)
- Server applies `Speed * SpeedMult` to calculate new position
- Server validates against map boundaries and obstacles before accepting movement
- Hard boundary walls prevent players from escaping the 60x60 map

### Coin Collection
- Collection distance: 1.2 units (generous for latency compensation)
- Server detects proximity and increments score
- Coins removed immediately on server, reflected in next state broadcast

### Powerups
- **Speed boost**: 1.3x speed multiplier for 10 seconds
- **Magnet**: Attracts coins within 3.0 unit range
- Magnet effect pulls coins toward player gradually (0.1 units per server tick)

### Map Generation
- Procedural obstacle placement (10% probability per tile)
- Support for "flat" or "hills" terrain (selected in settings)
- Obstacles block movement but not visibility

## Testing Notes

- No formal test suite exists (this was an assignment/demo project)
- Test multiplayer by opening multiple browser tabs
- Use the latency slider in settings to test interpolation under different conditions
- Check browser console for WebSocket connection status and errors
- Server logs player positions every 2 seconds for debugging

## Important Constraints

- **Never use `any` type** in client-side code (per user preference)
- This project uses **vanilla JavaScript** (no TypeScript, no build step for client)
- Server is Go with minimal dependencies (only gorilla/websocket)
- Client relies on CDN-hosted Three.js (no npm build for client assets)
