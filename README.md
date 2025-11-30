# CoinClipers

A real-time multiplayer coin collection game demonstrating server-authoritative networking with client-side prediction and interpolation. Built with a Go WebSocket server and vanilla JavaScript client using Three.js for 3D rendering.

## Features

- **3D Gameplay**: Real-time 3D multiplayer experience using Three.js
- **Server Authority**: Single source of truth for all game state
- **Latency Simulation**: Configurable 0-500ms network lag simulation
- **Client Interpolation**: Smooth rendering despite network delays
- **Procedural Maps**: Dynamically generated terrain (flat or hills with obstacles)
- **Multiplayer Sessions**: Support for up to 4 concurrent players
- **Powerups**: Speed boost and magnet collectibles with timed effects
- **Responsive UI**: Menu, settings, lobby, game, and results screens

## Quick Start

### Prerequisites
- Go 1.19+
- Modern browser with WebSocket support

### Installation & Running

```bash
# Clone the repository
git clone https://github.com/sithtsar/CoinClipers.git
cd CoinClipers

# Run the game
make dev    # Development mode with hot reload
# or
make run    # Optimized production build

# Open in browser
# Then visit http://localhost:8080 in multiple tabs for multiplayer
```

### Available Commands

```bash
make help    # Show all available commands
make dev     # Run server in development mode with go run
make build   # Build server binary
make run     # Build and run server
make clean   # Remove temporary files and binaries
```

## Gameplay

1. **Join**: Open http://localhost:8080 and customize your player
2. **Configure**: Choose game settings (terrain type, simulation latency)
3. **Wait**: Game starts when 2+ players are ready (3 second countdown)
4. **Collect**: Move around the map to collect coins and powerups
5. **Score**: Highest score after 3 minutes wins

### Controls
- **Arrow Keys** or **WASD**: Move your player
- **Settings Icon**: Adjust game options (latency simulation)
- **Day/Night Toggle**: Switch rendering mode

### Powerups
- **Speed Boost**: Increases movement speed by 1.3x for 10 seconds
- **Magnet**: Attracts coins within 3-unit radius for 10 seconds

## System Architecture

### Complete System Data Flow Diagram

```mermaid
graph TB
    subgraph CLIENT["📱 CLIENT (Browser - Vanilla JS + Three.js)"]
        INPUT["⌨️ Input Handler<br/>Arrow Keys / WASD"]
        PREDICT["🎯 Client-Side Prediction<br/>Apply movement immediately to local player<br/>dx, dz normalized deltas"]
        RENDER3D["🎨 Three.js Renderer<br/>Orthographic camera<br/>Renders players, coins, powerups, terrain"]
        INTERP["📊 Interpolation Engine<br/>Buffers timestamped server states<br/>Renders at current_time - 100ms<br/>Smooth remote player motion"]
        NETCLIENT["🌐 Network Layer<br/>WebSocket connection<br/>Latency Simulator: 0-500ms"]
        UI["📋 UI Manager<br/>Menu, Lobby, HUD, Settings<br/>Latency slider, day/night toggle"]
    end

    subgraph SERVER["🖥️ SERVER (Go - Authoritative)"]
        CONNMGR["🔌 Connection Manager<br/>Accept WebSocket connections<br/>Track active players per session"]
        INPUTPROC["📥 Input Processor<br/>Receive movement commands from clients<br/>Validate not out of bounds"]
        PHYSICSENGINE["⚙️ Physics Engine<br/>Apply movement: Speed × SpeedMult<br/>Check map boundaries (0-60)<br/>Detect collisions with obstacles"]
        COLLISION["💥 Collision Detector<br/>Player-Coin proximity: 1.2 units<br/>Player-Powerup proximity: 1.2 units<br/>Coin-Magnet: 3.0 unit radius"]
        GAMESTATE["📦 Game State Manager<br/>Players: {pos, velocity, score, powerups}<br/>Coins: {pos, active}<br/>Powerups: {type, pos, active, timer}<br/>Obstacles: {pos}"]
        SPAWNER["🌱 Spawn System (1s tick)<br/>Spawn coins based on spawn rate<br/>Spawn powerups randomly<br/>Update powerup timers<br/>Remove expired powerups"]
        VALIDATE["✅ Authority Validator<br/>Confirm coin collection<br/>Update player score<br/>Apply powerup effects"]
        BROADCAST["📡 Broadcast System (50ms tick)<br/>Send complete world state to all clients<br/>Include: players, coins, powerups, game time"]
    end

    subgraph NETWORK["🌍 Network Transport"]
        WSOCKET["WebSocket<br/>Real-time bidirectional<br/>No networking middleware"]
        LAGOUT["⏱️ Outgoing Latency Buffer<br/>Delay messages: 0-500ms"]
        LAGIN["⏱️ Incoming Latency Buffer<br/>Delay messages: 0-500ms"]
    end

    subgraph GAMELOGIC["🎮 Game Logic Flow"]
        LOBBY["🚪 Lobby State<br/>Wait for 2+ players"]
        COUNTDOWN["⏳ Countdown State<br/>3 second countdown"]
        PLAYING["▶️ Playing State<br/>Active gameplay"]
        FINISHED["🏁 Finished State<br/>Show results"]
    end

    INPUT -->|"Player presses key"| PREDICT
    PREDICT -->|"Immediate local movement"| RENDER3D
    PREDICT -->|"Send movement<br/>{dx, dz}"| NETCLIENT

    NETCLIENT -->|"Queue output"| LAGOUT
    LAGOUT -->|"After latency delay"| WSOCKET
    WSOCKET -->|"Send to server"| INPUTPROC

    INPUTPROC -->|"Validate bounds"| PHYSICSENGINE
    PHYSICSENGINE -->|"Update position"| GAMESTATE
    GAMESTATE -->|"Check proximity"| COLLISION
    COLLISION -->|"Coin collected"| VALIDATE
    VALIDATE -->|"Award score"| GAMESTATE

    SPAWNER -->|"1s interval"| GAMESTATE
    GAMESTATE -->|"Generate state"| BROADCAST
    BROADCAST -->|"Send world state<br/>{players[], coins[], powerups[], time}"| WSOCKET

    WSOCKET -->|"Receive from server"| LAGIN
    LAGIN -->|"After latency delay"| NETCLIENT
    NETCLIENT -->|"Buffer with timestamp"| INTERP
    INTERP -->|"Interpolated remote players"| RENDER3D
    INTERP -->|"Update UI (score, timer)"| UI

    RENDER3D -->|"Display to user"| CLIENT
    UI -->|"Display UI state"| CLIENT

    CONNMGR -->|"Manage sessions"| GAMELOGIC
    GAMELOGIC -->|"Control flow"| SPAWNER
    GAMELOGIC -->|"Control flow"| BROADCAST

    style CLIENT fill:#e1f5ff
    style SERVER fill:#fff3e0
    style NETWORK fill:#f3e5f5
    style GAMELOGIC fill:#e8f5e9
```

### Detailed Message Formats

**Client → Server (50ms average):**
```json
{
  "type": "input",
  "dx": -1,        // Normalized direction
  "dz": 0          // Range: -1 to 1
}
```

**Server → Client (50ms interval):**
```json
{
  "players": [
    {
      "id": "player-1",
      "position": {"x": 30, "z": 30},
      "score": 5,
      "shape": "cube",
      "speedMult": 1.0,
      "hasMagnet": false
    }
  ],
  "coins": [
    {"position": {"x": 15, "z": 20}}
  ],
  "powerups": [
    {
      "id": "powerup-1",
      "type": "speedBoost",
      "position": {"x": 45, "z": 50},
      "duration": 10
    }
  ],
  "gameState": "playing",
  "time": 45.2
}
```

### Server (`server/`)
- **Language**: Go
- **Protocol**: WebSocket (raw, no middleware)
- **Authority**: Authoritative game state management
- **Tick Rate**:
  - 1 second: Coin/powerup spawning, powerup effect updates
  - 50ms (20Hz): World state broadcasting
- **Collision Detection**: Server-validated (no client-side scoring)
- **Map Size**: 60x60 tile grid
- **Session Support**: Multiple concurrent game sessions

**Key Responsibilities**:
1. Accept and manage WebSocket connections
2. Validate all client input (movement)
3. Detect collisions and award coins
4. Spawn coins and powerups
5. Broadcast authoritative game state at regular intervals

### Client (`client/`)
- **Language**: Vanilla JavaScript (no framework)
- **Rendering**: Three.js (CDN-hosted)
- **Network**: WebSocket with artificial latency simulation
- **Interpolation**: Smooth state transitions using timestamp-based buffering
- **Prediction**: Client-side local movement with server corrections
- **UI**: Responsive screens for menu, lobby, game, and results

**Key Responsibilities**:
1. Render 3D game world with Three.js
2. Send movement input to server
3. Predict local player movement
4. Interpolate remote player positions
5. Display game state and UI

### Configuration

All game parameters are defined in `config.yaml`:
- Game duration and tick rates
- Player movement speeds and powerup multipliers
- Coin/powerup spawn rates and collection distances
- Network simulation settings (latency range)
- Visual parameters (lighting, terrain, obstacles)

## Network Model

### Server Authority
- **Single Source of Truth**: Server validates all physics and collisions
- **Input-Only**: Clients only send movement deltas (dx, dz)
- **State Broadcasting**: Full game state sent every 50ms

### Latency Handling
- **Configurable Lag**: 0-500ms simulation via client UI
- **Interpolation Buffer**: 100ms offset for smooth rendering
- **Client Prediction**: Local player gets immediate movement response
- **Correction**: Server corrections applied when position diverges

## Project Structure

```
CoinClipers/
├── server/           # Go WebSocket server
│   ├── main.go       # Main server logic and game loop
│   ├── config.go     # Configuration loading
│   ├── go.mod        # Go dependencies
│   └── go.sum        # Dependency checksums
├── client/           # Browser-based client
│   ├── index.html    # Main HTML with UI screens
│   ├── js/
│   │   ├── game.js              # Main game logic
│   │   ├── network.js           # WebSocket wrapper
│   │   ├── assets.js            # 3D asset management
│   │   └── modules/
│   │       ├── InterpolationEngine.js  # State interpolation
│   │       └── ConfigManager.js        # Config handling
│   └── css/
│       └── style.css  # UI and game styling
├── config.yaml       # Game configuration
├── Makefile          # Build targets
├── README.md         # This file
└── docs/             # Additional documentation
```

## Development

### Building the Server
```bash
cd server
go build -o main main.go
```

### Running in Development
```bash
make dev
```

### Testing Multiplayer
Open http://localhost:8080 in multiple browser tabs. Each tab represents a different player in the same session.

### Debugging
- Browser console shows WebSocket connection status and errors
- Server logs player positions every 2 seconds (enable with debug flag)
- Check `config.yaml` for all tunable parameters

## Technical Details

### Game Loop
1. **Input Processing** (continuous): Receive player movement commands
2. **Spawn Cycle** (1s): Generate coins and powerups
3. **Physics Update** (1s): Apply powerup effects, update timers
4. **Broadcast** (50ms): Send world state to all clients
5. **Collision Detection**: Server-side validation for all interactions

### Client-Side Prediction & Interpolation
- Clients maintain a buffer of timestamped server states
- Rendering uses `current_time - 100ms` for interpolation
- Local player uses immediate client-side prediction
- Server corrections smoothly blend in when needed

### Coin Collection
- Server checks proximity (1.2 unit radius) every 50ms
- Collected coins removed immediately
- Score updated in broadcast
- Respawn handled by spawn cycle

## Performance Notes

- Server handles up to 4 concurrent players per session
- 20Hz broadcast rate maintains smooth gameplay with reasonable bandwidth
- Procedural generation ensures unique maps each game
- No database dependency—game state is ephemeral

## Browser Compatibility

Requires modern browser with:
- WebSocket API
- ES6+ JavaScript
- WebGL (for Three.js rendering)

Tested on:
- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+

## Assignment Compliance

CoinClipers fulfills all requirements from the Associate Game Developer Test:

### ✅ Architecture Requirements
- **Two Components**: Go server + vanilla JavaScript client
- **Server Authoritative**: All game state validated server-side
- **Raw WebSocket**: No networking middleware (Photon, Mirror, etc.)

### ✅ Part A: Game Requirements
- **Lobby**: Players wait for 2+ players before countdown starts
- **Gameplay**:
  - Players control cube shapes on procedurally generated map
  - Coins spawn randomly every second
  - Collection triggers score increase via server validation
- **Server Authority**:
  - Clients send only movement input (dx, dz deltas)
  - Server validates all collisions and scoring
  - No client-side score modification possible

### ✅ Part B: Network Quality Simulation
- **Latency Simulation**: 0-500ms configurable on client UI
- **Bidirectional Delay**: Both incoming and outgoing messages delayed
- **Realistic Conditions**: Can test under various network conditions

### ✅ Part C: Evaluation Criteria
- **Smoothness (Interpolation)**:
  - Client-side prediction for local player (immediate feedback)
  - Interpolation engine buffers server states with timestamps
  - Remote players smoothly interpolate despite 200ms+ latency
- **Security (Server Authority)**:
  - Clients cannot self-report coins
  - Server validates coin collection (proximity-based)
  - Server maintains single source of truth for all game state

## Credits

Built as a networking assignment demonstrating server-authoritative game architecture with client-side prediction and network latency mitigation.

## License

This project is provided as-is for educational purposes.