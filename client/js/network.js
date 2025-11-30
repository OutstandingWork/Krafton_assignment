export class Network {
    constructor(url, lagMs, onUpdate, onError) {
        this.socket = new WebSocket(url);
        this.lagMs = lagMs || 0;
        this.onUpdate = onUpdate;
        this.onError = onError;
        this.socket.onopen = () => {
            console.log("WS Open");
        };
        this.socket.onmessage = (event) => {
            // Add full lag to incoming messages to simulate network latency
            setTimeout(() => {
                try {
                    const state = JSON.parse(event.data);
                    this.onUpdate(state);
                } catch (e) {
                    console.error('Error parsing state', e);
                }
            }, this.lagMs);
        };
        this.socket.onclose = (event) => {
            console.log("WS Closed", event.code, event.reason);
            if (this.onError)
                this.onError("Connection closed");
        };
        this.socket.onerror = (error) => {
            console.log("WS Error", error);
            if (this.onError)
                this.onError("Connection failed");
        };
    }
    sendInput(dx, dz, extra = {}) {
        if (this.socket.readyState === WebSocket.OPEN) {
            const payload = JSON.stringify({ dx, dz, ...extra });
            // Minimal delay for outgoing messages to simulate local processing
            setTimeout(() => {
                this.socket.send(payload);
            }, Math.min(10, this.lagMs * 0.1)); // Max 10ms local delay
        }
    }
    sendBlockAction(action, x, z) {
        this.sendInput(0, 0, { blockAction: action, blockX: x, blockZ: z });
    }
    requestChunk(cx, cz) {
        this.sendInput(0, 0, { requestChunk: `${cx}_${cz}` });
    }
    close() {
        if (this.socket) {
            this.socket.onclose = null;
            this.socket.close();
        }
    }
}
