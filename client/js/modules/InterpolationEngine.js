import * as THREE from 'three';

/**
 * InterpolationEngine handles smooth player movement interpolation and extrapolation
 * for networked multiplayer games with latency.
 */
export class InterpolationEngine {
    constructor(interpolationOffset = 200) {
        this.interpolationOffset = interpolationOffset;
    }

    /**
     * Set the interpolation offset (typically matches network latency)
     * @param {number} offset - Offset in milliseconds
     */
    setInterpolationOffset(offset) {
        this.interpolationOffset = offset;
    }

    /**
     * Interpolate player position based on buffered server states
     * @param {Array} buffer - Array of state snapshots {x, z, t}
     * @param {number} renderTime - Current render time
     * @returns {{x: number, z: number} | null} - Interpolated position or null if buffer is too small
     */
    interpolate(buffer, renderTime) {
        if (buffer.length < 2) {
            return null;
        }

        // Handle extrapolation cases with velocity-based estimation
        if (renderTime <= buffer[0].t) {
            // Render time is before oldest sample - use velocity-based backward extrapolation
            if (buffer.length >= 2) {
                const velocity = this.calculateVelocity(buffer[0], buffer[1]);
                const dt = buffer[0].t - renderTime;
                return {
                    x: buffer[0].x - velocity.x * dt,
                    z: buffer[0].z - velocity.z * dt
                };
            }
            return { x: buffer[0].x, z: buffer[0].z };
        } else if (renderTime >= buffer[buffer.length - 1].t) {
            // Render time is after newest sample - use velocity-based forward extrapolation
            if (buffer.length >= 2) {
                const lastIdx = buffer.length - 1;
                const velocity = this.calculateVelocity(buffer[lastIdx - 1], buffer[lastIdx]);
                const dt = renderTime - buffer[lastIdx].t;
                // Limit extrapolation to prevent wild predictions
                const maxExtrapolation = 200; // Max 200ms extrapolation
                const clampedDt = Math.min(dt, maxExtrapolation);
                return {
                    x: buffer[lastIdx].x + velocity.x * clampedDt,
                    z: buffer[lastIdx].z + velocity.z * clampedDt
                };
            }
            return { x: buffer[buffer.length - 1].x, z: buffer[buffer.length - 1].z };
        }

        // Find bracketing samples for interpolation
        let prev = buffer[0];
        let next = buffer[1];

        for (let i = 1; i < buffer.length; i++) {
            if (buffer[i].t >= renderTime) {
                prev = buffer[i - 1];
                next = buffer[i];
                break;
            }
        }

        // Interpolate between bracketing samples
        const total = next.t - prev.t;
        if (total === 0) {
            return { x: next.x, z: next.z };
        }

        const elapsed = renderTime - prev.t;
        const alpha = Math.max(0, Math.min(1, elapsed / total));

        return {
            x: prev.x + (next.x - prev.x) * alpha,
            z: prev.z + (next.z - prev.z) * alpha
        };
    }

    /**
     * Calculate velocity between two states (units per millisecond)
     * @param {Object} state1 - Earlier state {x, z, t}
     * @param {Object} state2 - Later state {x, z, t}
     * @returns {{x: number, z: number}} - Velocity vector
     */
    calculateVelocity(state1, state2) {
        const dt = state2.t - state1.t;
        if (dt === 0) {
            return { x: 0, z: 0 };
        }

        return {
            x: (state2.x - state1.x) / dt,
            z: (state2.z - state1.z) / dt
        };
    }

    /**
     * Perform client-side prediction reconciliation with smooth corrections
     * @param {THREE.Vector3} predictedPos - Client-predicted position
     * @param {Object} serverState - Server authoritative state {x, z}
     * @param {number} speedMult - Current speed multiplier
     * @param {number} baseSpeed - Base movement speed
     * @returns {THREE.Vector3} - Reconciled position
     */
    reconcile(predictedPos, serverState, speedMult = 1.0, baseSpeed = 0.12) {
        const serverPos = new THREE.Vector3(serverState.x, predictedPos.y, serverState.z);
        const dist = predictedPos.distanceTo(serverPos);

        // Adaptive thresholds based on speed multiplier
        const speedAdjustedThreshold = baseSpeed * speedMult * 2;
        const snapThreshold = Math.max(3.0, speedAdjustedThreshold * 4); // Major discrepancy
        const smoothThreshold = Math.max(1.0, speedAdjustedThreshold); // Minor discrepancy

        if (dist > snapThreshold) {
            // Major discrepancy - snap to server position
            return serverPos.clone();
        } else if (dist > smoothThreshold) {
            // Minor discrepancy - smooth correction
            const lerpFactor = Math.min(0.2, dist / smoothThreshold * 0.1);
            return predictedPos.clone().lerp(serverPos, lerpFactor);
        }

        // Within acceptable threshold - keep predicted position
        return predictedPos.clone();
    }

    /**
     * Clean old samples from buffer to prevent memory bloat
     * @param {Array} buffer - State buffer
     * @param {number} currentTime - Current time
     * @param {number} maxAge - Maximum age of samples to keep (ms)
     * @returns {Array} - Cleaned buffer
     */
    cleanBuffer(buffer, currentTime, maxAge = 1000) {
        const cutoffTime = currentTime - maxAge;
        return buffer.filter(sample => sample.t >= cutoffTime);
    }

    /**
     * Get recommended render time based on current time and offset
     * @param {number} currentTime - Current time (performance.now())
     * @returns {number} - Render time for interpolation
     */
    getRenderTime(currentTime) {
        return currentTime - this.interpolationOffset;
    }
}
