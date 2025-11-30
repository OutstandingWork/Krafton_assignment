import * as THREE from 'three';
import { Network } from './network.js';
import { AssetManager } from './assets.js';
import { InterpolationEngine } from './modules/InterpolationEngine.js';
import { configManager } from './modules/ConfigManager.js';

let INTERPOLATION_OFFSET = 200; // Default matches assignment requirement (200ms latency)
let interpolationEngine = new InterpolationEngine(INTERPOLATION_OFFSET);
let gameConfig = null; // Will be loaded from server
let myId = null;
let session = null;
const players = {};
const coins = {};
const powerups = {};
const birds = [];
const windTrails = [];
let camera = null;
let scene = null;
let renderer = null;
let keys = {};
let net = null;
let assets = null;
let mapMesh = null;
let localPlayerPos = new THREE.Vector3();
let localPlayerSpeedMult = 1.0;
let lastFrameTime = Date.now();
let frameCount = 0;
let lastFpsUpdate = Date.now();
let isNightMode = false;
let ambientLight, dirLight;
let particles = [];
let centerText = null;
function initThree() {
    assets = new AssetManager(gameConfig);
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87CEEB);
    const aspect = window.innerWidth / window.innerHeight;
    const d = 10; // Zoomed in more
    camera = new THREE.OrthographicCamera(-d * aspect, d * aspect, d, -d, 1, 1000);
    camera.position.set(20, 20, 20);
    camera.lookAt(scene.position);
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    const container = document.getElementById('game');
    while (container.firstChild && container.firstChild.tagName === 'CANVAS') {
        container.removeChild(container.firstChild);
    }
    container.appendChild(renderer.domElement);
    const lightingConfig = gameConfig?.lighting || { ambient_intensity: 0.8, directional_intensity: 1.0, shadow_map_size: 2048 };
    ambientLight = new THREE.AmbientLight(0xffffff, lightingConfig.ambient_intensity);
    scene.add(ambientLight);
    dirLight = new THREE.DirectionalLight(0xffffff, lightingConfig.directional_intensity);
    dirLight.position.set(30, 50, 20);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = lightingConfig.shadow_map_size;
    dirLight.shadow.mapSize.height = lightingConfig.shadow_map_size;
    dirLight.shadow.camera.left = -40;
    dirLight.shadow.camera.right = 40;
    dirLight.shadow.camera.top = 40;
    dirLight.shadow.camera.bottom = -40;
    scene.add(dirLight);
    for (let i = 0; i < 15; i++) {
        const b = assets.createBird();
        b.position.set((Math.random() - 0.5) * 30, 4 + Math.random() * 3, (Math.random() - 0.5) * 30);
        b.userData = { velocity: new THREE.Vector3(0, 0, 0) };
        scene.add(b);
        birds.push(b);
    }

}
function showMenu() {
    document.getElementById('menu').classList.remove('hidden');
    document.getElementById('settings').classList.add('hidden');
    document.getElementById('lobby').classList.add('hidden');
    document.getElementById('game').classList.add('hidden');
    document.getElementById('game-over').classList.add('hidden');
    if (net) {
        net.close();
        net = null;
    }
    session = null;
    myId = null;
    // Reset prediction
    localPlayerPos.set(0, 0, 0);
    localPlayerSpeedMult = 1.0;
    if (renderer) {
        renderer.dispose();
        const container = document.getElementById('game');
        if (container && container.firstChild)
            container.removeChild(container.firstChild);
    }
    scene = null;
    camera = null;
    renderer = null;
    for (let id in players)
        delete players[id];
    for (let id in coins)
        delete coins[id];
    for (let id in powerups)
        delete powerups[id];
    birds.length = 0;
    windTrails.length = 0;
}
function showSettings() {
    document.getElementById('menu').classList.add('hidden');
    document.getElementById('settings').classList.remove('hidden');
}
function startGame() {
    document.getElementById('settings').classList.add('hidden');
    document.getElementById('lobby').classList.remove('hidden');
    const latVal = parseInt(document.getElementById('latency').value) || 0;
    INTERPOLATION_OFFSET = latVal; // Match interpolation to latency
    interpolationEngine.setInterpolationOffset(latVal); // Update engine
    const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    net = new Network(`${protocol}//${location.host}/ws?session=global`, latVal, (state) => {
        if (state.session) {
            session = state.session;
            if (state.yourId)
                myId = state.yourId;
        }
        if (!session)
            return; // Wait for first session state
        if (session.state === 'finished') {
            showGameOver();
        }
        else if (session.state === 'playing') {
            if (!scene) {
                initThree();
                // Generate and add map
                generateMap();
                // Init Local Pos from Server once
                if (session.players[myId]) {
                    localPlayerPos.set(session.players[myId].x, 0.5, session.players[myId].z);
                }
            }
            document.getElementById('lobby').classList.add('hidden');
            document.getElementById('game').classList.remove('hidden');
            document.getElementById('game-over').classList.add('hidden');
            updateGame(state);
        }
        else {
            updateLobby();
        }
    }, (error) => {
        document.getElementById('players').innerHTML = `<div style="color: #ff5252;">Connection Error: ${error}</div>`;
    });
}
function updateLobby() {
    let html = '';
    for (const p of Object.values(session.players)) {
        html += `<div><span style="color:${p.color}">${p.username}</span></div>`;
    }
    document.getElementById('players').innerHTML = html;
    if (session.countdown && session.countdown > 0) {
        document.getElementById('countdown').innerText = `Battle starts in ${session.countdown}...`;
    }
    else if (session.state === 'waiting') {
        document.getElementById('countdown').innerText = `Waiting for more heroes...`;
    }
}
function showGameOver() {
    document.getElementById('game').classList.add('hidden');
    document.getElementById('game-over').classList.remove('hidden');
    const board = document.getElementById('scoreboard');
    let html = '';
    const sorted = Object.values(session.players).sort((a, b) => b.score - a.score);
    sorted.forEach((p, index) => {
        html += `<div class="${index === 0 ? 'winner' : ''}"><span>${index + 1}. ${p.username}</span><span>${p.score} Gold</span></div>`;
    });
    board.innerHTML = html;
}
const getChunkSize = () => gameConfig?.map?.chunk_size || 16;
const CHUNK_SIZE = 16; // Default fallback
function noise(x, z) {
    // Simple pseudo-Perlin noise using sine waves
    const n1 = Math.sin(x * 0.01) * Math.cos(z * 0.01);
    const n2 = Math.sin(x * 0.005 + z * 0.007) * 0.5;
    const n3 = Math.sin(x * 0.02 + z * 0.015) * 0.3;
    return n1 + n2 + n3;
}
function generateChunkData(cx, cz) {
    const data = new Array(CHUNK_SIZE * CHUNK_SIZE).fill(0);
    const MAP_SIZE = gameConfig?.map?.size || 60;
    const centerX = MAP_SIZE / 2;
    const centerZ = MAP_SIZE / 2;

    for (let r = 0; r < CHUNK_SIZE; r++) {
        for (let c = 0; c < CHUNK_SIZE; c++) {
            const idx = r * CHUNK_SIZE + c;
            const wx = cx * CHUNK_SIZE + c;
            const wz = cz * CHUNK_SIZE + r;

            // Distance from center
            const dx = wx - centerX;
            const dz = wz - centerZ;
            const distFromCenter = Math.sqrt(dx * dx + dz * dz);

            // World boundary walls (impassable)
            if (wx <= 1 || wx >= MAP_SIZE-2 || wz <= 1 || wz >= MAP_SIZE-2) {
                data[idx] = 2; // obstacle (rock wall)
            }
            // River on the right side (x > 50)
            else if (wx > 50) {
                data[idx] = 1; // water
            }
            // Central hill
            else if (distFromCenter < 12) {
                const height = 1 - (distFromCenter / 12);
                if (height > 0.8) {
                    data[idx] = 6; // snow on top
                } else if (height > 0.4) {
                    data[idx] = 4; // forest on slopes
                } else {
                    data[idx] = 0; // grass at base
                }
            }
            // Random rocks around the hill
            else if (distFromCenter < 18 && Math.random() < 0.08) {
                data[idx] = 2; // obstacle (rock)
            }
            // Default grass
            else {
                data[idx] = 0; // grass
            }
        }
    }
    return data;
}

function generateMap() {
    const MAP_SIZE = gameConfig?.map?.size || 60;
    const chunksX = Math.ceil(MAP_SIZE / CHUNK_SIZE);
    const chunksZ = Math.ceil(MAP_SIZE / CHUNK_SIZE);
    mapMesh = new THREE.Group();
    for (let cx = 0; cx < chunksX; cx++) {
        for (let cz = 0; cz < chunksZ; cz++) {
            const chunkData = generateChunkData(cx, cz);
            const chunkMesh = assets.createChunkMesh(chunkData, cx, cz);
            mapMesh.add(chunkMesh);
        }
    }
    scene.add(mapMesh);

    // Add KRAFTON text in the center
    centerText = createCenterText();
    scene.add(centerText);
}

function createCenterText() {
    // Create 3D text geometry for "KRAFTON"
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    canvas.width = 512;
    canvas.height = 128;

    // Create gradient background
    const gradient = context.createLinearGradient(0, 0, canvas.width, 0);
    gradient.addColorStop(0, '#1a237e'); // Dark blue
    gradient.addColorStop(0.5, '#3949ab'); // Krafton blue
    gradient.addColorStop(1, '#1a237e'); // Dark blue

    context.fillStyle = gradient;
    context.fillRect(0, 0, canvas.width, canvas.height);

    // Add some texture/noise effect
    context.fillStyle = 'rgba(255, 255, 255, 0.1)';
    for (let i = 0; i < 50; i++) {
        const x = Math.random() * canvas.width;
        const y = Math.random() * canvas.height;
        const size = Math.random() * 2;
        context.beginPath();
        context.arc(x, y, size, 0, Math.PI * 2);
        context.fill();
    }

    context.font = 'Bold 72px Arial';
    context.fillStyle = '#FFFFFF';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText('KRAFTON', canvas.width / 2, canvas.height / 2);

    // Add golden glow effect
    context.shadowColor = '#FFD700';
    context.shadowBlur = 10;
    context.strokeStyle = '#FFD700';
    context.lineWidth = 2;
    context.strokeText('KRAFTON', canvas.width / 2, canvas.height / 2);

    const texture = new THREE.CanvasTexture(canvas);
    texture.generateMipmaps = false;
    texture.minFilter = THREE.LinearFilter;

    const textMaterial = new THREE.SpriteMaterial({
        map: texture,
        transparent: true,
        alphaTest: 0.1
    });
    const textSprite = new THREE.Sprite(textMaterial);

    // Scale and position the text
    textSprite.scale.set(10, 2.5, 1);
    textSprite.position.set(30, 4, 30); // Center of 60x60 map, elevated

    return textSprite;
}

function updateFPS() {
    frameCount++;
    const now = Date.now();
    if (now - lastFpsUpdate >= 1000) {
        document.getElementById('fps').innerText = frameCount;
        frameCount = 0;
        lastFpsUpdate = now;
    }
}

function updateGame(state) {
    const serverTime = state.t || performance.now(); // Use server time for synchronized timestamps
    for (const [id, pData] of Object.entries(session.players)) {
        if (!players[id]) {
            const meshGroup = assets.createPlayerMesh(pData.shape, pData.color);
            scene.add(meshGroup);
            players[id] = { mesh: meshGroup, buffer: [], lastPos: new THREE.Vector3(pData.x, 0.5, pData.z) };
        }
        players[id].buffer.push({ x: pData.x, z: pData.z, t: serverTime });
        if (players[id].buffer.length > 25)  // Increased buffer size for better interpolation
            players[id].buffer.shift();
        if (id === myId) {
            document.getElementById('score').innerText = pData.score.toString();
            localPlayerSpeedMult = pData.speedMult || 1.0;

            // Update power-up indicator
            if (pData.speedMult && pData.speedMult > 1.0) {
                document.getElementById('powerup-indicator').style.display = 'block';
                document.getElementById('powerup-type').innerText = '⚡ Speed Boost';
                // Add speed boost visual effect
                if (players[id] && players[id].mesh) {
                    players[id].mesh.children.forEach(child => {
                        if (child.material) {
                            child.material.emissive = new THREE.Color(0x444400);
                        }
                    });
                }
            } else if (pData.magnetActive) {
                document.getElementById('powerup-indicator').style.display = 'block';
                document.getElementById('powerup-type').innerText = '🧲 Magnet';
                // Add magnet visual effect
                if (players[id] && players[id].mesh) {
                    players[id].mesh.children.forEach(child => {
                        if (child.material) {
                            child.material.emissive = new THREE.Color(0x440044);
                        }
                    });
                }
            } else {
                document.getElementById('powerup-indicator').style.display = 'none';
                // Reset visual effects
                if (players[id] && players[id].mesh) {
                    players[id].mesh.children.forEach(child => {
                        if (child.material) {
                            child.material.emissive = new THREE.Color(0x000000);
                        }
                    });
                }
            }

            // --- RECONCILIATION ---
            // Compare local predicted pos with server authoritative pos
            const serverPos = new THREE.Vector3(pData.x, 0.5, pData.z);
            const dist = localPlayerPos.distanceTo(serverPos);

            // Adaptive thresholds based on speed multiplier and latency
            const baseSpeed = gameConfig?.player?.base_speed || 0.12;
            const speedAdjustedThreshold = baseSpeed * localPlayerSpeedMult * 2;
            const snapThreshold = Math.max(3.0, speedAdjustedThreshold * 4); // Major discrepancy
            const smoothThreshold = Math.max(1.0, speedAdjustedThreshold); // Minor discrepancy

            if (dist > snapThreshold) {
                // Only snap for major discrepancies (teleport/lag spike)
                localPlayerPos.copy(serverPos);
            } else if (dist > smoothThreshold) {
                // Smooth correction for smaller discrepancies
                const lerpFactor = Math.min(0.2, dist / smoothThreshold * 0.1);
                localPlayerPos.lerp(serverPos, lerpFactor);
            }
            // Positions within smooth threshold are left as-is for smoother movement
        }
    }
    const activeCoinIds = new Set();
    if (session.coins) {
        session.coins.forEach((c) => {
            activeCoinIds.add(c.id);
            if (!coins[c.id]) {
                const meshGroup = assets.createCoinMesh();
                meshGroup.position.set(c.x, 1, c.z);
                scene.add(meshGroup);
                coins[c.id] = meshGroup;
            }
            const coinMesh = coins[c.id];
            const dx = c.x - coinMesh.position.x;
            const dz = c.z - coinMesh.position.z;
            const dist = Math.sqrt(dx * dx + dz * dz);

            // Check if any player has magnet active and coin is in range
            let isBeingAttracted = false;
            const magnetRange = gameConfig ? gameConfig.player.magnet_range : 3.0;
            for (const pid in session.players) {
                const player = session.players[pid];
                if (player.magnetActive) {
                    const pdx = player.x - c.x;
                    const pdz = player.z - c.z;
                    const pDist = Math.sqrt(pdx * pdx + pdz * pdz);
                    if (pDist < magnetRange) {
                        isBeingAttracted = true;
                        // Add attraction visual effect
                        if (Math.random() < 0.3) {
                            createMagnetTrail(c.x, c.z, player.x, player.z);
                        }
                        break;
                    }
                }
            }

            if (dist > 5) {
                coinMesh.position.set(c.x, 1, c.z);
            }
            else {
                coinMesh.position.x += dx * 0.2;
                coinMesh.position.z += dz * 0.2;
            }

            // Make attracted coins glow with enhanced gold
            const baseIntensity = gameConfig ? gameConfig.coin.material.emissive_intensity : 2.0;
            const attractedIntensity = baseIntensity * 1.5; // 50% brighter when attracted
            if (isBeingAttracted && coinMesh.children[0]) {
                coinMesh.children[0].material.emissive.setHex(gameConfig ? gameConfig.coin.material.emissive : 0xFFEA00);
                coinMesh.children[0].material.emissiveIntensity = attractedIntensity;
            } else if (coinMesh.children[0]) {
                coinMesh.children[0].material.emissive.setHex(gameConfig ? gameConfig.coin.material.emissive : 0xFFEA00);
                coinMesh.children[0].material.emissiveIntensity = baseIntensity;
            }

            coinMesh.rotation.y += 0.05;
        });
    }
    for (const id in coins) {
        if (!activeCoinIds.has(parseInt(id))) {
            // Coin was collected - create particle effect
            const coinMesh = coins[id];
            if (coinMesh) {
                createCoinPickupEffect(coinMesh.position.x, coinMesh.position.y, coinMesh.position.z);
            }
            scene.remove(coins[id]);
            delete coins[id];
        }
    }
    const activePowerupIds = new Set();
    if (session.powerups) {
        session.powerups.forEach((p) => {
            activePowerupIds.add(p.id);
            if (!powerups[p.id]) {
                const meshGroup = assets.createPowerupMesh(p.type);
                meshGroup.position.set(p.x, 1, p.z);
                scene.add(meshGroup);
                powerups[p.id] = meshGroup;
            }
            const powerupMesh = powerups[p.id];
            const dx = p.x - powerupMesh.position.x;
            const dz = p.z - powerupMesh.position.z;
            if (Math.sqrt(dx * dx + dz * dz) > 5) {
                powerupMesh.position.set(p.x, 1, p.z);
            }
            else {
                powerupMesh.position.x += dx * 0.2;
                powerupMesh.position.z += dz * 0.2;
            }
            // Enhanced rotation and floating animation
            powerupMesh.rotation.y += 0.05;
            powerupMesh.position.y = 1 + Math.sin(Date.now() * 0.003 + p.id) * 0.2;

            // Pulsing glow effect
            const intensity = 0.8 + Math.sin(Date.now() * 0.01 + p.id) * 0.2;
            powerupMesh.children.forEach(child => {
                if (child.material && child.material.emissive) {
                    child.material.emissiveIntensity = intensity;
                }
            });
        });
    }
    for (const id in powerups) {
        if (!activePowerupIds.has(parseInt(id))) {
            // Power-up was collected - create particle effect
            const powerupMesh = powerups[id];
            if (powerupMesh) {
                createPowerupPickupEffect(powerupMesh.position.x, powerupMesh.position.y, powerupMesh.position.z);
            }
            scene.remove(powerups[id]);
            delete powerups[id];
        }
    }
    let startTime = session.startTime;
    if (typeof startTime === 'string')
        startTime = new Date(startTime).getTime();
    const elapsed = Date.now() - startTime;
    const remaining = Math.max(0, 60000 - elapsed); // 1 minute = 60000ms
    const min = Math.floor(remaining / 60000);
    const sec = Math.floor((remaining % 60000) / 1000);
    document.getElementById('timer').innerText = `${min}:${sec.toString().padStart(2, '0')}`;
}

function createWindTrail(position) {
    const trail = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), assets.materials.trail);
    trail.position.copy(position);
    trail.position.y = 0.2;
    trail.rotation.x = -Math.PI / 2;
    trail.userData = { life: 1.0 };
    scene.add(trail);
    windTrails.push(trail);
}

function createCoinPickupEffect(x, y, z) {
    // Create sparkle particles
    for (let i = 0; i < 8; i++) {
        const sparkle = new THREE.Mesh(
            new THREE.SphereGeometry(0.05, 4, 4),
            new THREE.MeshBasicMaterial({ color: 0xFFFF00, transparent: true, opacity: 1.0 })
        );
        sparkle.position.set(x, y + 0.5, z);
        sparkle.userData = {
            velocity: new THREE.Vector3(
                (Math.random() - 0.5) * 0.2,
                Math.random() * 0.15 + 0.05,
                (Math.random() - 0.5) * 0.2
            ),
            life: 1.0,
            type: 'coin-sparkle'
        };
        scene.add(sparkle);
        particles.push(sparkle);
    }

    // Light flash effect
    const light = new THREE.PointLight(0xFFFF00, 2, 3);
    light.position.set(x, y + 0.5, z);
    scene.add(light);
    setTimeout(() => scene.remove(light), 200);
}

function createPowerupPickupEffect(x, y, z) {
    // Create burst of colored particles
    for (let i = 0; i < 12; i++) {
        const color = Math.random() > 0.5 ? 0x00E676 : 0xFF1744; // Speed green or magnet red
        const particle = new THREE.Mesh(
            new THREE.SphereGeometry(0.04, 4, 4),
            new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 1.0 })
        );
        particle.position.set(x, y, z);
        particle.userData = {
            velocity: new THREE.Vector3(
                (Math.random() - 0.5) * 0.3,
                Math.random() * 0.2 + 0.1,
                (Math.random() - 0.5) * 0.3
            ),
            life: 1.0,
            type: 'powerup-sparkle'
        };
        scene.add(particle);
        particles.push(particle);
    }

    // Bright flash effect
    const light = new THREE.PointLight(0xFFFFFF, 3, 4);
    light.position.set(x, y, z);
    scene.add(light);
    setTimeout(() => scene.remove(light), 300);
}

function createMagnetTrail(fromX, fromZ, toX, toZ) {
    // Create a glowing line between magnet player and coin
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array([
        fromX, 1.5, fromZ,
        toX, 1.5, toZ
    ]);
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const material = new THREE.LineBasicMaterial({
        color: 0xff00ff,
        transparent: true,
        opacity: 0.6
    });

    const line = new THREE.Line(geometry, material);
    line.userData = { life: 0.5, type: 'magnet-trail' };
    scene.add(line);
    particles.push(line);
}

function createParticle(x, y, z, color = 0xffffff, velocity = null, life = 1.0) {
    const particle = new THREE.Mesh(
        new THREE.SphereGeometry(0.03, 3, 3),
        new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 1.0 })
    );
    particle.position.set(x, y, z);
    particle.userData = {
        velocity: velocity || new THREE.Vector3(
            (Math.random() - 0.5) * 0.1,
            Math.random() * 0.1,
            (Math.random() - 0.5) * 0.1
        ),
        life: life,
        type: 'generic'
    };
    scene.add(particle);
    particles.push(particle);
}
function animate() {
    requestAnimationFrame(animate);
    updateFPS();
    if (session && session.state === 'playing') {
        let dx = 0, dz = 0;
        if (keys['w'] || keys['ArrowUp'])
            dz = -1;
        if (keys['s'] || keys['ArrowDown'])
            dz = 1;
        if (keys['a'] || keys['ArrowLeft'])
            dx = -1;
        if (keys['d'] || keys['ArrowRight'])
            dx = 1;
        if (dx !== 0 || dz !== 0) {
            net.sendInput(dx, dz);
            // Client Side Prediction - match server speed
            const baseSpeed = gameConfig?.player?.base_speed || 0.12;
            const speed = baseSpeed * localPlayerSpeedMult;
            localPlayerPos.x += dx * speed;
            localPlayerPos.z += dz * speed;
        }
        // Camera Follow Local (zoomed in)
        const mapSize = gameConfig?.map?.size || 60;
        const targetX = Math.max(0, Math.min(mapSize, localPlayerPos.x + 10));
        const targetZ = Math.max(0, Math.min(mapSize, localPlayerPos.z + 10));
        camera.position.x += (targetX - camera.position.x) * 0.1;
        camera.position.z += (targetZ - camera.position.z) * 0.1;
        camera.lookAt(camera.position.x - 10, 0, camera.position.z - 10);
        const renderTime = performance.now() - INTERPOLATION_OFFSET;
        for (const id in players) {
            const p = players[id];
            if (id === myId) {
                // Apply Predicted Pos
                p.mesh.position.copy(localPlayerPos);
                // Animation Logic for local
                const moving = (dx !== 0 || dz !== 0);
                if (moving) {
                    p.mesh.position.y = 0.5 + Math.sin(Date.now() * 0.02) * 0.1;
                    if (Math.random() < 0.3)
                        createWindTrail(p.mesh.position);
                }
                else {
                    p.mesh.position.y = 0.5;
                    p.mesh.scale.set(1, 1 + Math.sin(Date.now() * 0.005) * 0.05, 1);
                }
            }
            else {
                // Remote Interpolation using InterpolationEngine
                const buffer = p.buffer;
                const interpolatedPos = interpolationEngine.interpolate(buffer, renderTime);

                if (interpolatedPos) {
                    const newX = interpolatedPos.x;
                    const newZ = interpolatedPos.z;

                    // Remote Animation
                    const dist = Math.sqrt(Math.pow(newX - p.mesh.position.x, 2) + Math.pow(newZ - p.mesh.position.z, 2));
                    if (dist > 0.01) {
                        p.mesh.position.y = 0.5 + Math.sin(Date.now() * 0.02) * 0.1;
                        if (Math.random() < 0.3)
                            createWindTrail(p.mesh.position);
                    }
                    else {
                        p.mesh.position.y = 0.5;
                        p.mesh.scale.set(1, 1 + Math.sin(Date.now() * 0.005) * 0.05, 1);
                    }
                    p.mesh.position.x = newX;
                    p.mesh.position.z = newZ;
                }
            }
        }
        // Animate fish and fireflies
        if (mapMesh) {
            mapMesh.traverse((child) => {
                if (child.name === "fish") {
                    child.userData.velocity.x += (Math.random() - 0.5) * 0.005;
                    child.userData.velocity.z += (Math.random() - 0.5) * 0.005;
                    child.userData.velocity.multiplyScalar(0.98);
                    child.userData.velocity.clampLength(0, 0.02);
                    child.position.add(child.userData.velocity);
                    // Keep fish in water bounds (river area)
                    if (child.position.x > 60 || child.position.x < 45)
                        child.userData.velocity.x *= -1;
                    if (child.position.z > 60 || child.position.z < 0)
                        child.userData.velocity.z *= -1;
                    child.lookAt(child.position.clone().add(child.userData.velocity));
                }
                else if (child.name === "firefly") {
                    child.userData.velocity.x += (Math.random() - 0.5) * 0.01;
                    child.userData.velocity.y += (Math.random() - 0.5) * 0.01;
                    child.userData.velocity.z += (Math.random() - 0.5) * 0.01;
                    child.userData.velocity.multiplyScalar(0.95);
                    child.userData.velocity.clampLength(0, 0.08);
                    child.position.add(child.userData.velocity);
                    // Keep fireflies in bounds
                    if (child.position.x > 60 || child.position.x < 0)
                        child.userData.velocity.x *= -1;
                    if (child.position.y > 5 || child.position.y < 0.5)
                        child.userData.velocity.y *= -1;
                    if (child.position.z > 60 || child.position.z < 0)
                        child.userData.velocity.z *= -1;
                    // Glow effect
                    child.material.emissiveIntensity = 0.3 + Math.random() * 0.7;
                }
            });
        }

        birds.forEach(b => {
            b.userData.velocity.x += (Math.random() - 0.5) * 0.01;
            b.userData.velocity.z += (Math.random() - 0.5) * 0.01;
            b.userData.velocity.multiplyScalar(0.99);
            b.userData.velocity.clampLength(0, 0.05);
            b.position.add(b.userData.velocity);
            if (b.position.x > 65 || b.position.x < -5)
                b.userData.velocity.x *= -1;
            if (b.position.z > 65 || b.position.z < -5)
                b.userData.velocity.z *= -1;
            b.lookAt(b.position.clone().add(b.userData.velocity));
        });
        for (let i = windTrails.length - 1; i >= 0; i--) {
            const t = windTrails[i];
            t.userData.life -= 0.05;
            t.material.opacity = t.userData.life * 0.4;
            t.scale.multiplyScalar(0.95);
            if (t.userData.life <= 0) {
                scene.remove(t);
                windTrails.splice(i, 1);
            }
        }

        // Update particles
        for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.userData.life -= 0.03;

            if (p.userData.type === 'magnet-trail') {
                // Magnet trails fade out
                if (p.material) {
                    p.material.opacity = p.userData.life * 2;
                }
            } else {
                // Regular particles
                p.position.add(p.userData.velocity);
                if (p.material) {
                    p.material.opacity = p.userData.life;
                }

                // Add some gravity to particles
                if (p.userData.type === 'coin-sparkle' || p.userData.type === 'powerup-sparkle') {
                    p.userData.velocity.y -= 0.005;
                }
            }

            if (p.userData.life <= 0) {
                scene.remove(p);
                particles.splice(i, 1);
            }
        }

        // Animate center text
        if (centerText) {
            centerText.position.y = 4 + Math.sin(Date.now() * 0.001) * 0.3;
            centerText.rotation.z = Math.sin(Date.now() * 0.0005) * 0.05;
        }
    }
    birds.forEach(b => {
        b.userData.velocity.x += (Math.random() - 0.5) * 0.01;
        b.userData.velocity.z += (Math.random() - 0.5) * 0.01;
        b.userData.velocity.multiplyScalar(0.99);
        b.userData.velocity.clampLength(0, 0.05);
        b.position.add(b.userData.velocity);
        if (b.position.x > 65 || b.position.x < -5)
            b.userData.velocity.x *= -1;
        if (b.position.z > 65 || b.position.z < -5)
            b.userData.velocity.z *= -1;
        b.lookAt(b.position.clone().add(b.userData.velocity));
    });
    for (let i = windTrails.length - 1; i >= 0; i--) {
        const t = windTrails[i];
        t.userData.life -= 0.05;
        t.material.opacity = t.userData.life * 0.4;
        t.scale.multiplyScalar(0.95);
        if (t.userData.life <= 0) {
            scene.remove(t);
            windTrails.splice(i, 1);
        }
    }
    if (renderer && scene && camera) {
        renderer.render(scene, camera);
    }
}
window.addEventListener('keydown', (e) => { keys[e.key] = true; });
window.addEventListener('keyup', (e) => { keys[e.key] = false; });
window.addEventListener('resize', () => {
    if (!camera)
        return;
    const aspect = window.innerWidth / window.innerHeight;
    const d = 10; // Match the zoomed in value
    camera.left = -d * aspect;
    camera.right = d * aspect;
    camera.top = d;
    camera.bottom = -d;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});
function toggleDayNight() {
    isNightMode = !isNightMode;
    const btn = document.getElementById('daynight-btn');
    const lightingConfig = gameConfig?.lighting || {
        ambient_intensity: 0.8,
        ambient_intensity_night: 0.3,
        directional_intensity: 1.0,
        directional_intensity_night: 0.2
    };

    if (isNightMode) {
        // Night mode
        scene.background.setHex(0x000011);
        ambientLight.color.setHex(0x001122);
        ambientLight.intensity = lightingConfig.ambient_intensity_night;
        dirLight.intensity = lightingConfig.directional_intensity_night;
        dirLight.color.setHex(0x444466);
        btn.textContent = '☀️ Day';
        btn.style.background = '#FF9800';
    } else {
        // Day mode
        scene.background.setHex(0x87CEEB);
        ambientLight.color.setHex(0xffffff);
        ambientLight.intensity = lightingConfig.ambient_intensity;
        dirLight.intensity = lightingConfig.directional_intensity;
        dirLight.color.setHex(0xffffff);
        btn.textContent = '🌙 Night';
        btn.style.background = '#2196F3';
    }

    // Update glowing materials
    updateGlowingMaterials();

    // Update center text appearance
    if (centerText && centerText.material) {
        if (isNightMode) {
            centerText.material.emissive = new THREE.Color(0x444466);
        } else {
            centerText.material.emissive = new THREE.Color(0x000000);
        }
    }
}

function updateGlowingMaterials() {
    if (!mapMesh) return;

    mapMesh.traverse((child) => {
        if (child.name === "coin" && child.material) {
            if (isNightMode) {
                child.material.emissive.setHex(0x444400);
                child.material.emissiveIntensity = 0.5;
            } else {
                // Restore original coin emissive for day mode
                child.material.emissive.setHex(0xFFEA00);
                child.material.emissiveIntensity = 2.0;
            }
        }
        if (child.name === "firefly" && child.material) {
            if (isNightMode) {
                child.material.emissive.setHex(0x444400);
                child.material.emissiveIntensity = 1.0;
            } else {
                child.material.emissive.setHex(0x000000);
                child.material.emissiveIntensity = 0;
            }
        }
    });

    // Update coin materials (coins are separate objects, not part of mapMesh)
    const coinConfig = gameConfig?.coin?.material || { color: 0xFFD700, emissive: 0xFFEA00, emissive_intensity: 2.0, emissive_intensity_night: 1.5 };
    for (const coinId in coins) {
        const coinMesh = coins[coinId];
        if (coinMesh && coinMesh.children[0] && coinMesh.children[0].material) {
            const mat = coinMesh.children[0].material;
            mat.color.setHex(coinConfig.color); // Always gold base
            mat.emissive.setHex(coinConfig.emissive); // Always gold emissive
            mat.emissiveIntensity = isNightMode ? coinConfig.emissive_intensity_night : coinConfig.emissive_intensity;
        }
    }

    // Update water glow
    if (isNightMode) {
        assets.materials.water.emissive.setHex(0x001122);
        assets.materials.water.emissiveIntensity = 0.3;
    } else {
        assets.materials.water.emissive.setHex(0x000000);
        assets.materials.water.emissiveIntensity = 0;
    }
}

window.showSettings = showSettings;
window.startGame = startGame;
window.showMenu = showMenu;
window.toggleDayNight = toggleDayNight;

// Set up event listeners after DOM is loaded
document.addEventListener('DOMContentLoaded', async () => {
    // Load configuration from server
    gameConfig = await configManager.fetchConfig();
    console.log('Game configuration loaded');

    // Menu buttons
    const enterRealmBtn = document.getElementById('enter-realm-btn');
    if (enterRealmBtn) {
        enterRealmBtn.addEventListener('click', showSettings);
    }

    // Settings buttons
    const findMatchBtn = document.getElementById('find-match-btn');
    if (findMatchBtn) {
        findMatchBtn.addEventListener('click', startGame);
    }

    const backBtn = document.getElementById('back-btn');
    if (backBtn) {
        backBtn.addEventListener('click', showMenu);
    }

    // Game over button
    const returnMenuBtn = document.getElementById('return-menu-btn');
    if (returnMenuBtn) {
        returnMenuBtn.addEventListener('click', showMenu);
    }

    // In-game buttons
    const dayNightBtn = document.getElementById('daynight-btn');
    if (dayNightBtn) {
        dayNightBtn.addEventListener('click', toggleDayNight);
    }

    const quitBtn = document.getElementById('quit-btn');
    if (quitBtn) {
        quitBtn.addEventListener('click', showMenu);
    }
});

animate();
