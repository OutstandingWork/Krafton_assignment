package main

import (
	"encoding/json"
	"io/ioutil"
	"time"

	"gopkg.in/yaml.v2"
)

// Config represents the entire configuration structure
type Config struct {
	Game      GameConfig      `yaml:"game" json:"game"`
	Player    PlayerConfig    `yaml:"player" json:"player"`
	Coin      CoinConfig      `yaml:"coin" json:"coin"`
	Powerup   PowerupConfig   `yaml:"powerup" json:"powerup"`
	Map       MapConfig       `yaml:"map" json:"map"`
	UI        UIConfig        `yaml:"ui" json:"ui"`
	Rendering RenderingConfig `yaml:"rendering" json:"rendering"`
	Lighting  LightingConfig  `yaml:"lighting" json:"lighting"`
	Network   NetworkConfig   `yaml:"network" json:"network"`
}

type GameConfig struct {
	DurationMinutes        int     `yaml:"duration_minutes" json:"duration_minutes"`
	MaxPlayers             int     `yaml:"max_players" json:"max_players"`
	TickRateMS             int     `yaml:"tick_rate_ms" json:"tick_rate_ms"`
	MaxCoins               int     `yaml:"max_coins" json:"max_coins"`
	CoinSpawnProbability   float64 `yaml:"coin_spawn_probability" json:"coin_spawn_probability"`
	PowerupSpawnProbability float64 `yaml:"powerup_spawn_probability" json:"powerup_spawn_probability"`
	MaxPowerups            int     `yaml:"max_powerups" json:"max_powerups"`
}

type PlayerConfig struct {
	BaseSpeed                  float64 `yaml:"base_speed" json:"base_speed"`
	Size                       float64 `yaml:"size" json:"size"`
	SpeedBoostMultiplier       float64 `yaml:"speed_boost_multiplier" json:"speed_boost_multiplier"`
	SpeedBoostDurationSeconds  int     `yaml:"speed_boost_duration_seconds" json:"speed_boost_duration_seconds"`
	MagnetRange                float64 `yaml:"magnet_range" json:"magnet_range"`
	MagnetDurationSeconds      int     `yaml:"magnet_duration_seconds" json:"magnet_duration_seconds"`
}

type CoinConfig struct {
	Size               float64        `yaml:"size" json:"size"`
	CollectionDistance float64        `yaml:"collection_distance" json:"collection_distance"`
	Material           MaterialConfig `yaml:"material" json:"material"`
}

type MaterialConfig struct {
	Color                   int     `yaml:"color" json:"color"`
	Metalness               float64 `yaml:"metalness" json:"metalness"`
	Roughness               float64 `yaml:"roughness" json:"roughness"`
	Emissive                int     `yaml:"emissive" json:"emissive"`
	EmissiveIntensity       float64 `yaml:"emissive_intensity" json:"emissive_intensity"`
	EmissiveIntensityNight  float64 `yaml:"emissive_intensity_night" json:"emissive_intensity_night"`
}

type PowerupConfig struct {
	Size               float64            `yaml:"size" json:"size"`
	CollectionDistance float64            `yaml:"collection_distance" json:"collection_distance"`
	Speed              PowerupTypeConfig  `yaml:"speed" json:"speed"`
	Magnet             PowerupTypeConfig  `yaml:"magnet" json:"magnet"`
}

type PowerupTypeConfig struct {
	Color             int     `yaml:"color" json:"color"`
	Emissive          int     `yaml:"emissive" json:"emissive"`
	EmissiveIntensity float64 `yaml:"emissive_intensity" json:"emissive_intensity"`
}

type MapConfig struct {
	Size                int     `yaml:"size" json:"size"`
	ChunkSize           int     `yaml:"chunk_size" json:"chunk_size"`
	ObstacleProbability float64 `yaml:"obstacle_probability" json:"obstacle_probability"`
}

type UIConfig struct {
	CountdownSeconds int                    `yaml:"countdown_seconds" json:"countdown_seconds"`
	GameStates       map[string]string      `yaml:"game_states" json:"game_states"`
}

type RenderingConfig struct {
	InterpolationOffsetMS    int     `yaml:"interpolation_offset_ms" json:"interpolation_offset_ms"`
	FPSUpdateIntervalMS      int     `yaml:"fps_update_interval_ms" json:"fps_update_interval_ms"`
	ParticleLifetimeFrames   int     `yaml:"particle_lifetime_frames" json:"particle_lifetime_frames"`
	WindTrailLifetime        float64 `yaml:"wind_trail_lifetime" json:"wind_trail_lifetime"`
	MagnetTrailLifetime      float64 `yaml:"magnet_trail_lifetime" json:"magnet_trail_lifetime"`
}

type LightingConfig struct {
	AmbientIntensity           float64 `yaml:"ambient_intensity" json:"ambient_intensity"`
	AmbientIntensityNight      float64 `yaml:"ambient_intensity_night" json:"ambient_intensity_night"`
	DirectionalIntensity       float64 `yaml:"directional_intensity" json:"directional_intensity"`
	DirectionalIntensityNight  float64 `yaml:"directional_intensity_night" json:"directional_intensity_night"`
	ShadowMapSize              int     `yaml:"shadow_map_size" json:"shadow_map_size"`
}

type NetworkConfig struct {
	LagMS                       int     `yaml:"lag_ms" json:"lag_ms"`
	BufferSize                  int     `yaml:"buffer_size" json:"buffer_size"`
	SnapThreshold               float64 `yaml:"snap_threshold" json:"snap_threshold"`
	SmoothCorrectionThreshold   float64 `yaml:"smooth_correction_threshold" json:"smooth_correction_threshold"`
}

var AppConfig *Config

// LoadConfig loads the configuration from the YAML file
func LoadConfig(filename string) (*Config, error) {
	data, err := ioutil.ReadFile(filename)
	if err != nil {
		return nil, err
	}

	var config Config
	err = yaml.Unmarshal(data, &config)
	if err != nil {
		return nil, err
	}

	return &config, nil
}

// GetTickRate returns the tick rate as a time.Duration
func (c *GameConfig) GetTickRate() time.Duration {
	return time.Duration(c.TickRateMS) * time.Millisecond
}

// GetGameDuration returns the game duration as a time.Duration
func (c *GameConfig) GetGameDuration() time.Duration {
	return time.Duration(c.DurationMinutes) * time.Minute
}

// GetSpeedBoostDuration returns speed boost duration as time.Duration
func (c *PlayerConfig) GetSpeedBoostDuration() time.Duration {
	return time.Duration(c.SpeedBoostDurationSeconds) * time.Second
}

// GetMagnetDuration returns magnet duration as time.Duration
func (c *PlayerConfig) GetMagnetDuration() time.Duration {
	return time.Duration(c.MagnetDurationSeconds) * time.Second
}

// ToJSON converts the config to JSON bytes for sending to client
func (c *Config) ToJSON() ([]byte, error) {
	return json.Marshal(c)
}
