/**
 * ConfigManager handles fetching and caching game configuration from the server
 */
export class ConfigManager {
    constructor() {
        this.config = null;
        this.loaded = false;
    }

    /**
     * Fetch configuration from the server
     * @returns {Promise<Object>} - The configuration object
     */
    async fetchConfig() {
        try {
            const response = await fetch('/api/config');
            if (!response.ok) {
                throw new Error(`Failed to fetch config: ${response.statusText}`);
            }
            this.config = await response.json();
            this.loaded = true;
            console.log('Configuration loaded successfully:', this.config);
            return this.config;
        } catch (error) {
            console.error('Error fetching configuration:', error);
            // Return default fallback config
            return this.getDefaultConfig();
        }
    }

    /**
     * Get the loaded configuration
     * @returns {Object|null} - The configuration object or null if not loaded
     */
    getConfig() {
        if (!this.loaded) {
            console.warn('Config not loaded yet. Call fetchConfig() first.');
        }
        return this.config;
    }

    /**
     * Wait for config to be loaded
     * @returns {Promise<Object>} - The configuration object
     */
    async waitForConfig() {
        if (this.loaded) {
            return this.config;
        }
        return await this.fetchConfig();
    }

    /**
     * Get default configuration as fallback
     * @returns {Object} - Default configuration
     */
    getDefaultConfig() {
        return {
            game: {
                duration_minutes: 1,
                max_players: 4,
                tick_rate_ms: 50,
                max_coins: 150,
                coin_spawn_probability: 0.3,
                powerup_spawn_probability: 0.05,
                max_powerups: 5
            },
            player: {
                base_speed: 0.12,
                size: 1.0,
                speed_boost_multiplier: 1.3,
                speed_boost_duration_seconds: 10,
                magnet_range: 3.0,
                magnet_duration_seconds: 10
            },
            coin: {
                size: 0.5,
                collection_distance: 1.2,
                material: {
                    color: 0xFFD700,
                    metalness: 1.0,
                    roughness: 0.1,
                    emissive: 0xFFEA00,
                    emissive_intensity: 2.0,
                    emissive_intensity_night: 0.5
                }
            },
            powerup: {
                size: 0.6,
                collection_distance: 1.2,
                speed: {
                    color: 0x00E676,
                    emissive: 0x00E676,
                    emissive_intensity: 0.8
                },
                magnet: {
                    color: 0xFF1744,
                    emissive: 0xFF1744,
                    emissive_intensity: 0.8
                }
            },
            map: {
                size: 60,
                chunk_size: 16,
                obstacle_probability: 0.1
            },
            ui: {
                countdown_seconds: 5,
                game_states: {
                    waiting: "waiting",
                    countdown: "countdown",
                    playing: "playing",
                    finished: "finished",
                    ended: "ended"
                }
            },
            rendering: {
                interpolation_offset_ms: 100,
                fps_update_interval_ms: 1000,
                particle_lifetime_frames: 60,
                wind_trail_lifetime: 1.0,
                magnet_trail_lifetime: 0.5
            },
            lighting: {
                ambient_intensity: 0.8,
                ambient_intensity_night: 0.3,
                directional_intensity: 1.0,
                directional_intensity_night: 0.2,
                shadow_map_size: 2048
            },
            network: {
                lag_ms: 0,
                buffer_size: 25,
                snap_threshold: 2.0,
                smooth_correction_threshold: 0.5
            }
        };
    }
}

// Create singleton instance
export const configManager = new ConfigManager();
