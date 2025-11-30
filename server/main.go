package main

import (
	"fmt"
	"log"
	"math"
	mrand "math/rand"
	"net/http"
	"path/filepath"
	"strconv"
	"sync"
	"time"

	"github.com/gorilla/websocket"
)

// Configuration variables (loaded from config.yaml)
var (
	TickRate     time.Duration
	MAP_SIZE     int
	PlayerSize   float64
	CoinSize     float64
	Speed        float64
	MaxPlayers   int
	GameDuration time.Duration
	LagMS        int
	MaxCoins     int
	MagnetRange  float64
	SpeedBoostMult float64
	SpeedBoostDuration time.Duration
	MagnetDuration time.Duration
	CoinCollectionDistance float64
	PowerupCollectionDistance float64
	ObstacleProbability float64
)

const (
	// Tile Types
	TileGround   = 0
	TileObstacle = 2 // Rock
)

type Player struct {
	ID           string    `json:"id"`
	X            float64   `json:"x"`
	Z            float64   `json:"z"`
	Score        int       `json:"score"`
	Color        string    `json:"color"`
	Shape        string    `json:"shape"`
	Username     string    `json:"username"`
	SpeedMult    float64   `json:"speedMult"`
	MagnetActive bool      `json:"magnetActive"`
	PowerupExp   time.Time `json:"-"`
}

type Coin struct {
	ID int     `json:"id"`
	X  float64 `json:"x"`
	Z  float64 `json:"z"`
}

type Powerup struct {
	ID   int     `json:"id"`
	Type string  `json:"type"`
	X    float64 `json:"x"`
	Z    float64 `json:"z"`
}

type Session struct {
	mu        sync.RWMutex       `json:"-"`
	ID        string             `json:"id"`
	Players   map[string]*Player `json:"players"`
	Coins     []Coin             `json:"coins"`
	Powerups  []Powerup          `json:"powerups"`
	Map       []int              `json:"map"` // flat array
	State     string             `json:"state"`
	StartTime time.Time          `json:"startTime"`
	Countdown int                `json:"countdown"`
}

type WorldState struct {
	Timestamp int64    `json:"t"`
	Session   *Session `json:"session"`
	YourID    string   `json:"yourId,omitempty"`
}

type InputPayload struct {
	Dx           float64 `json:"dx"`
	Dz           float64 `json:"dz"`
	RequestChunk string  `json:"requestChunk,omitempty"` // "x_z"
}

var (
	sessions = make(map[string]*Session)
	clients  = make(map[string]map[string]*websocket.Conn)
	mutex    = sync.Mutex{}
	upgrader = websocket.Upgrader{CheckOrigin: func(r *http.Request) bool { return true }}
	playerID = 0
	entityID = 0
	gameMap  [][]int // Will be initialized after config is loaded
)

func generateID() string {
	playerID++
	return strconv.Itoa(playerID)
}

func generateSessionID() string {
	return fmt.Sprintf("session-%d", mrand.Intn(10000))
}

func wsHandler(w http.ResponseWriter, r *http.Request) {
	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		return
	}
	defer conn.Close()

	sessionID := r.URL.Query().Get("session")
	if sessionID == "" {
		sessionID = "global"
	}

	mutex.Lock()
	session, exists := sessions[sessionID]
	if !exists {
		session = &Session{
			ID:      sessionID,
			Players: make(map[string]*Player),
			State:   "waiting",
			Map:     make([]int, MAP_SIZE*MAP_SIZE),
		}
		for i := 0; i < MAP_SIZE; i++ {
			for j := 0; j < MAP_SIZE; j++ {
				session.Map[i*MAP_SIZE+j] = gameMap[i][j]
			}
		}
	}
	sessions[sessionID] = session
	mutex.Unlock()

	playerID := generateID()
	player := &Player{
		ID:        playerID,
		X:         mrand.Float64() * float64(MAP_SIZE),
		Z:         mrand.Float64() * float64(MAP_SIZE),
		Score:     0,
		Color:     "blue", // default
		Shape:     "circle",
		Username:  fmt.Sprintf("Player%s", playerID),
		SpeedMult: 1.0,
	}

	session.mu.Lock()
	session.Players[playerID] = player
	session.mu.Unlock()

	mutex.Lock()
	if clients[sessionID] == nil {
		clients[sessionID] = make(map[string]*websocket.Conn)
	}
	clients[sessionID][playerID] = conn
	mutex.Unlock()

	defer func() {
		mutex.Lock()
		delete(clients[sessionID], playerID)
		session.mu.Lock()
		delete(session.Players, playerID)
		session.mu.Unlock()
		mutex.Unlock()
	}()

	for {
		var input InputPayload
		err := conn.ReadJSON(&input)
		if err != nil {
			break
		}

		session.mu.Lock()
		if p, exists := session.Players[playerID]; exists {
			// Update player position based on input
			newX := p.X + input.Dx*Speed*p.SpeedMult
			newZ := p.Z + input.Dz*Speed*p.SpeedMult

			// Boundary checks with hard walls
			mapSizeFloat := float64(MAP_SIZE)
			if newX >= 0 && newX < mapSizeFloat && newZ >= 0 && newZ < mapSizeFloat {
				// Check for obstacles and world boundaries
				tileX := int(math.Floor(newX))
				tileZ := int(math.Floor(newZ))
				if tileX >= 0 && tileX < MAP_SIZE && tileZ >= 0 && tileZ < MAP_SIZE {
					if session.Map[tileZ*MAP_SIZE+tileX] != TileObstacle {
						p.X = newX
						p.Z = newZ
					}
				}
			} else {
				// Hard boundary walls - prevent escaping
				if newX < 0 {
					p.X = 0
				} else if newX >= mapSizeFloat {
					p.X = mapSizeFloat - 0.1
				}
				if newZ < 0 {
					p.Z = 0
				} else if newZ >= mapSizeFloat {
					p.Z = mapSizeFloat - 0.1
				}
			}

			// Check coin collection
			for i := len(session.Coins) - 1; i >= 0; i-- {
				coin := &session.Coins[i]
				dx := p.X - coin.X
				dz := p.Z - coin.Z
				dist := math.Sqrt(dx*dx + dz*dz)
				if dist < CoinCollectionDistance {
					p.Score++
					session.Coins = append(session.Coins[:i], session.Coins[i+1:]...)
				}
			}

			// Check powerup collection (more lenient collision)
			for i := len(session.Powerups) - 1; i >= 0; i-- {
				powerup := &session.Powerups[i]
				dx := p.X - powerup.X
				dz := p.Z - powerup.Z
				dist := math.Sqrt(dx*dx + dz*dz)
				if dist < PowerupCollectionDistance {
					switch powerup.Type {
					case "speed":
						p.SpeedMult = SpeedBoostMult
						p.PowerupExp = time.Now().Add(SpeedBoostDuration)
					case "magnet":
						p.MagnetActive = true
						p.PowerupExp = time.Now().Add(MagnetDuration)
					}
					session.Powerups = append(session.Powerups[:i], session.Powerups[i+1:]...)
				}
			}
		}
		session.mu.Unlock()
	}
}

func gameLoop() {
	ticker := time.NewTicker(1 * time.Second)
	for range ticker.C {
		mutex.Lock()
		for _, session := range sessions {
			session.mu.Lock()

			// Spawn coins
			if len(session.Coins) < MaxCoins && mrand.Float64() < AppConfig.Game.CoinSpawnProbability {
				coin := Coin{
					ID: entityID,
					X:  mrand.Float64() * float64(MAP_SIZE),
					Z:  mrand.Float64() * float64(MAP_SIZE),
				}
				entityID++
				session.Coins = append(session.Coins, coin)
			}

			// Spawn powerups
			if len(session.Powerups) < AppConfig.Game.MaxPowerups && mrand.Float64() < AppConfig.Game.PowerupSpawnProbability {
				powerupType := "speed"
				if mrand.Float64() < 0.5 {
					powerupType = "magnet"
				}
				powerup := Powerup{
					ID:   entityID,
					Type: powerupType,
					X:    mrand.Float64() * float64(MAP_SIZE),
					Z:    mrand.Float64() * float64(MAP_SIZE),
				}
				entityID++
				session.Powerups = append(session.Powerups, powerup)
			}

			// Update powerup effects
			now := time.Now()
			for _, p := range session.Players {
				if p.PowerupExp.Before(now) {
					p.SpeedMult = 1.0
					p.MagnetActive = false
				}
			}

			// Handle magnet effect
			for _, p := range session.Players {
				if p.MagnetActive {
					for i := len(session.Coins) - 1; i >= 0; i-- {
						coin := &session.Coins[i]
						dx := p.X - coin.X
						dz := p.Z - coin.Z
						dist := math.Sqrt(dx*dx + dz*dz)
						if dist < MagnetRange {
							// Move coin towards player
							if dist > 0.1 {
								coin.X += dx / dist * 0.1
								coin.Z += dz / dist * 0.1
							}
						}
					}
				}
			}

			// Game state management
			if session.State == "waiting" && len(session.Players) >= 1 {
				session.Countdown = AppConfig.UI.CountdownSeconds
				session.State = "countdown"
			}

			if session.State == "countdown" {
				session.Countdown--
				if session.Countdown <= 0 {
					session.State = "playing"
					session.StartTime = time.Now()
				}
			}

			if session.State == "playing" {
				if time.Since(session.StartTime) >= GameDuration {
					session.State = "finished"
					log.Printf("Game ended for session %s", session.ID)
					// Send finished state immediately, then disconnect after delay
					// The finished state will be sent in the next update cycle
					go func(sessionID string) {
						time.Sleep(3 * time.Second) // Give more time for final leaderboard with lag
						mutex.Lock()
						if sessionClients, exists := clients[sessionID]; exists {
							for pid, conn := range sessionClients {
								log.Printf("Disconnecting player %s", pid)
								conn.Close()
							}
							delete(clients, sessionID)
						}
						mutex.Unlock()
					}(session.ID)
				}
			}

			session.mu.Unlock()
		}
		mutex.Unlock()
	}
}

func configHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Access-Control-Allow-Origin", "*")

	configJSON, err := AppConfig.ToJSON()
	if err != nil {
		http.Error(w, "Failed to serialize config", http.StatusInternalServerError)
		return
	}

	w.Write(configJSON)
}

func main() {
	// Load configuration from YAML
	var err error
	AppConfig, err = LoadConfig("../config.yaml")
	if err != nil {
		log.Fatalf("Failed to load config: %v", err)
	}

	// Initialize configuration variables from loaded config
	TickRate = AppConfig.Game.GetTickRate()
	MAP_SIZE = AppConfig.Map.Size
	PlayerSize = AppConfig.Player.Size
	CoinSize = AppConfig.Coin.Size
	Speed = AppConfig.Player.BaseSpeed
	MaxPlayers = AppConfig.Game.MaxPlayers
	GameDuration = AppConfig.Game.GetGameDuration()
	LagMS = AppConfig.Network.LagMS
	MaxCoins = AppConfig.Game.MaxCoins
	MagnetRange = AppConfig.Player.MagnetRange
	SpeedBoostMult = AppConfig.Player.SpeedBoostMultiplier
	SpeedBoostDuration = AppConfig.Player.GetSpeedBoostDuration()
	MagnetDuration = AppConfig.Player.GetMagnetDuration()
	CoinCollectionDistance = AppConfig.Coin.CollectionDistance
	PowerupCollectionDistance = AppConfig.Powerup.CollectionDistance
	ObstacleProbability = AppConfig.Map.ObstacleProbability

	log.Printf("Configuration loaded successfully")
	log.Printf("Map Size: %d, Max Players: %d, Game Duration: %v", MAP_SIZE, MaxPlayers, GameDuration)

	// Initialize gameMap dynamically
	gameMap = make([][]int, MAP_SIZE)
	for i := range gameMap {
		gameMap[i] = make([]int, MAP_SIZE)
	}

	mrand.NewSource(time.Now().UnixNano())
	for i := 0; i < MAP_SIZE; i++ {
		for j := 0; j < MAP_SIZE; j++ {
			if mrand.Float64() < ObstacleProbability {
				gameMap[i][j] = TileObstacle
			}
		}
	}
	absPath, _ := filepath.Abs("../client")
	http.Handle("/", http.FileServer(http.Dir(absPath)))
	http.HandleFunc("/ws", wsHandler)
	http.HandleFunc("/api/config", configHandler)
	go gameLoop()
	go func() {
		ticker := time.NewTicker(TickRate)
		for range ticker.C {
			mutex.Lock()
			for sid, session := range sessions {
				session.mu.RLock()
				copiedSession := &Session{
					ID:        session.ID,
					Players:   make(map[string]*Player),
					Coins:     make([]Coin, len(session.Coins)),
					Powerups:  make([]Powerup, len(session.Powerups)),
					Map:       make([]int, len(session.Map)),
					State:     session.State,
					StartTime: session.StartTime,
					Countdown: session.Countdown,
				}
				for k, v := range session.Players {
					copiedSession.Players[k] = v
				}
				copy(copiedSession.Coins, session.Coins)
				copy(copiedSession.Powerups, session.Powerups)
				copy(copiedSession.Map, session.Map)
				session.mu.RUnlock()
				state := WorldState{Timestamp: time.Now().UnixMilli(), Session: copiedSession}
				for pid := range session.Players {
					state.YourID = pid
					if conn, ok := clients[sid][pid]; ok {
						go func(c *websocket.Conn, s WorldState) {
							time.Sleep(time.Duration(LagMS) * time.Millisecond)
							c.WriteJSON(s)
						}(conn, state)
					}
				}
			}
			mutex.Unlock()
		}
	}()

	// Position Logger
	go func() {
		ticker := time.NewTicker(2 * time.Second)
		for range ticker.C {
			mutex.Lock()
			for sid, session := range sessions {
				if len(session.Players) > 0 {
					log.Printf("--- [Ground Truth] Session %s ---", sid)
					for _, p := range session.Players {
						log.Printf("Player %s: (%.2f, %.2f) Score: %d", p.Username, p.X, p.Z, p.Score)
					}
				}
			}
			mutex.Unlock()
		}
	}()

	log.Println("Server running on :8080")
	log.Fatal(http.ListenAndServe(":8080", nil))
}
