# Development Guide

This guide covers development setup, architecture, and contribution guidelines for CoinClipers.

## Local Development Setup

### Requirements
- Go 1.19 or higher
- Node.js 16+ (for any frontend tooling)
- A modern web browser

### Getting Started

```bash
# Clone and navigate to the repository
git clone https://github.com/sithtsar/CoinClipers.git
cd CoinClipers

# Start the development server
make dev

# Open http://localhost:8080 in multiple tabs to test multiplayer
```

## Project Architecture

### Server (Go)
Located in `server/` directory:

- **main.go**: Core server logic including:
  - WebSocket connection handling
  - Game session management
  - Game loop (spawning, physics, broadcasting)
  - Collision detection and validation

- **config.go**: Configuration loading from `config.yaml`

The server maintains game state and broadcasts updates every 50ms (20Hz).

### Client (Vanilla JavaScript)
Located in `client/` directory:

- **index.html**: UI screens (menu, lobby, game, results)
- **js/game.js**: Main game loop, Three.js setup, entity management
- **js/network.js**: WebSocket wrapper with latency simulation
- **js/assets.js**: 3D asset management and procedural generation
- **js/modules/InterpolationEngine.js**: State interpolation logic
- **js/modules/ConfigManager.js**: Configuration handling

## Configuration

All game parameters are defined in `config.yaml`:

```yaml
Game:
  Duration: 180  # Game length in seconds
  TickRate: 50   # Broadcast rate in milliseconds
  MaxPlayers: 4

Player:
  Speed: 10
  SpeedMult: 1.3  # Powerup multiplier

Coins:
  MaxCount: 150
  SpawnRate: 1.0

Map:
  Width: 60
  Height: 60
  ObstacleChance: 0.1
```

## Development Workflow

### Making Changes

1. **Server changes**: Edit files in `server/`, restart `make dev`
2. **Client changes**: Refresh browser page (no build step required)
3. **Config changes**: Restart server for changes to take effect

### Testing Multiplayer

Open http://localhost:8080 in multiple browser tabs. Each tab is an independent client that connects to the same game session on the server.

### Debugging

**Browser Console**:
- WebSocket connection logs
- Game state messages
- JavaScript errors

**Server Logs**:
- Player connections/disconnections
- Game state updates
- Position validation

## Code Structure

### Message Protocol

**Client → Server** (input):
```json
{
  "dx": -1,
  "dz": 0
}
```

**Server → Client** (world state):
```json
{
  "players": [...],
  "coins": [...],
  "powerups": [...],
  "gameState": "playing|waiting|countdown",
  "time": 123.45
}
```

### Game Loop

```
Server (1-second loop):
  1. Check for new clients
  2. Spawn coins (if needed)
  3. Spawn powerups (if needed)
  4. Update powerup effects
  5. Validate player positions

Server (50ms loop):
  1. Broadcast current world state to all clients

Client (continuous):
  1. Receive server state
  2. Buffer state with timestamp
  3. Apply client-side prediction for local player
  4. Interpolate between buffered states
  5. Render scene
```

### Physics & Collision

- **Server Authority**: All collisions detected and validated server-side
- **Collection Distance**: 1.2 units for coins
- **Magnet Range**: 3.0 units
- **Map Boundaries**: Hard walls at (0,0) to (60,60)

## Performance Considerations

- 20Hz broadcast rate balances responsiveness with bandwidth
- Procedural map generation reduces memory footprint
- Client-side prediction masks latency effectively
- Interpolation smooths visual presentation

## Common Tasks

### Add a New Powerup
1. Define in `config.yaml`
2. Add spawn logic in `server/main.go`
3. Add client rendering in `client/js/assets.js`
4. Add collection logic in `server/main.go` and `client/js/game.js`

### Change Game Duration
Edit `config.yaml` → `Game.Duration`

### Adjust Player Speed
Edit `config.yaml` → `Player.Speed`

### Modify Map Size
Edit `config.yaml` → `Map.Width` and `Map.Height`

## Building for Production

```bash
# Build server binary
make build

# Run optimized server
make run
```

The server serves static client files from `client/` directory automatically.

## Troubleshooting

**Players can't connect**:
- Check firewall settings
- Ensure port 8080 is not in use
- Check browser console for WebSocket errors

**Game feels laggy**:
- Reduce latency simulation in settings
- Check network conditions
- Verify TickRate in config.yaml

**Map generation looks wrong**:
- Check Map.Width/Height in config.yaml
- Verify ObstacleChance parameter

## Future Improvements

- Implement account/leaderboard system
- Add different game modes
- Support for private/password-protected sessions
- Mobile touch controls
- Voice chat integration
