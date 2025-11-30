import * as THREE from 'three';
export class AssetManager {
    constructor(config = null) {
        this.config = config;
        this.materials = {};
        this.initMaterials();
        this.meshes = {}; // Cache meshes
    }
    initMaterials() {
        // Vibrant Palette
        this.materials.grass = new THREE.MeshStandardMaterial({
            color: 0x66BB6A, roughness: 0.8, flatShading: true
        });
        this.materials.dirt = new THREE.MeshStandardMaterial({
            color: 0x5D4037, roughness: 1.0, flatShading: true
        });
        this.materials.stone = new THREE.MeshStandardMaterial({
            color: 0x78909C, roughness: 0.6, flatShading: true
        });
        this.materials.water = new THREE.MeshStandardMaterial({
            color: 0x29B6F6, roughness: 0.1, flatShading: true, transparent: true, opacity: 0.85
        });
        this.materials.lilypad = new THREE.MeshStandardMaterial({
            color: 0x4CAF50, flatShading: true
        });
        // Use config for coin material if available
        const coinConfig = this.config?.coin?.material || {
            color: 0xFFD700,
            metalness: 1.0,
            roughness: 0.1,
            emissive: 0xFFEA00,
            emissive_intensity: 2.0
        };
        this.materials.coin = new THREE.MeshStandardMaterial({
            color: coinConfig.color,
            metalness: coinConfig.metalness,
            roughness: coinConfig.roughness,
            emissive: coinConfig.emissive,
            emissiveIntensity: coinConfig.emissive_intensity
        });
        this.materials.zombie = new THREE.MeshStandardMaterial({
            color: 0x2E7D32, flatShading: true
        });
        this.materials.zombieSkin = new THREE.MeshStandardMaterial({
            color: 0x81C784, flatShading: true
        });
        // Use config for powerup materials if available
        const speedConfig = this.config?.powerup?.speed || { color: 0x00E676, emissive: 0x00E676, emissive_intensity: 0.8 };
        const magnetConfig = this.config?.powerup?.magnet || { color: 0xFF1744, emissive: 0xFF1744, emissive_intensity: 0.8 };

        this.materials.speed = new THREE.MeshStandardMaterial({
            color: speedConfig.color,
            emissive: speedConfig.emissive,
            emissiveIntensity: speedConfig.emissive_intensity
        });
        this.materials.magnet = new THREE.MeshStandardMaterial({
            color: magnetConfig.color,
            emissive: magnetConfig.emissive,
            emissiveIntensity: magnetConfig.emissive_intensity
        });
        // Player Mats
        this.materials.playerRed = new THREE.MeshStandardMaterial({ color: 0xD50000, flatShading: true });
        this.materials.playerBlue = new THREE.MeshStandardMaterial({ color: 0x2962FF, flatShading: true });
        this.materials.playerGreen = new THREE.MeshStandardMaterial({ color: 0x00C853, flatShading: true });
        this.materials.playerYellow = new THREE.MeshStandardMaterial({ color: 0xFFD600, flatShading: true });
        // Minecraft Biomes
        this.materials.sand = new THREE.MeshStandardMaterial({
            color: 0xF4A460, roughness: 1.0, flatShading: true
        });
        this.materials.snow = new THREE.MeshStandardMaterial({
            color: 0xFFFFFF, roughness: 0.3, flatShading: true
        });
        this.materials.forest = new THREE.MeshStandardMaterial({
            color: 0x2E7D32, roughness: 0.9, flatShading: true
        });
        this.materials.wood = new THREE.MeshStandardMaterial({
            color: 0x3E2723, roughness: 1.0, flatShading: true
        });
        this.materials.leaves = new THREE.MeshStandardMaterial({
            color: 0x1B5E20, roughness: 1.0, flatShading: true
        });
        // Trail
        this.materials.trail = new THREE.MeshBasicMaterial({
            color: 0xffffff, transparent: true, opacity: 0.4, side: THREE.DoubleSide
        });
        // Sparkle
        this.materials.sparkle = new THREE.MeshBasicMaterial({
            color: 0xFFFF00, transparent: true, opacity: 0.8
        });
    }
    getMaterial(color) {
        if (color === 'red')
            return this.materials.playerRed;
        if (color === 'blue')
            return this.materials.playerBlue;
        if (color === 'green')
            return this.materials.playerGreen;
        return this.materials.playerYellow;
    }
    createChunkMesh(chunkData, cx, cz) {
        const group = new THREE.Group();
        const CHUNK_SIZE = 16;
        const BLOCK_SIZE = 1.0;
        const tileCount = CHUNK_SIZE * CHUNK_SIZE;
        const blockGeo = new THREE.BoxGeometry(1, 1, 1);
        // Instanced Meshes for performance
        const groundMesh = new THREE.InstancedMesh(blockGeo, this.materials.grass, tileCount);
        const sandMesh = new THREE.InstancedMesh(blockGeo, this.materials.sand, tileCount);
        const snowMesh = new THREE.InstancedMesh(blockGeo, this.materials.snow, tileCount);
        const forestMesh = new THREE.InstancedMesh(blockGeo, this.materials.forest, tileCount);
        const waterMesh = new THREE.InstancedMesh(blockGeo, this.materials.water, tileCount);
        const rockMesh = new THREE.InstancedMesh(blockGeo, this.materials.stone, tileCount);
        let gIdx = 0, sIdx = 0, snIdx = 0, fIdx = 0, wIdx = 0, rIdx = 0;
        const dummy = new THREE.Object3D();
        const decorGroup = new THREE.Group();
        const worldOffsetX = cx * CHUNK_SIZE * BLOCK_SIZE;
        const worldOffsetZ = cz * CHUNK_SIZE * BLOCK_SIZE;
        for (let r = 0; r < CHUNK_SIZE; r++) {
            for (let c = 0; c < CHUNK_SIZE; c++) {
                const idx = r * CHUNK_SIZE + c;
                const type = chunkData[idx];
                const xPos = c * BLOCK_SIZE + worldOffsetX;
                const zPos = r * BLOCK_SIZE + worldOffsetZ;
                // Common Ground Setup
                dummy.scale.set(1, 1, 1);
                if (type === 1) { // Water
                    dummy.position.set(xPos, -0.8, zPos);
                    dummy.scale.set(1, 0.8, 1);
                    dummy.updateMatrix();
                    waterMesh.setMatrixAt(wIdx++, dummy.matrix);
                    if (Math.random() < 0.15) {
                        const lily = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.05, 0.4), this.materials.lilypad);
                        lily.position.set(xPos, -0.38, zPos);
                        decorGroup.add(lily);
                    }
                    if (Math.random() < 0.05) {
                        const fish = this.createFish();
                        fish.position.set(xPos + (Math.random() - 0.5) * 0.8, -0.5, zPos + (Math.random() - 0.5) * 0.8);
                        decorGroup.add(fish);
                    }
                }
                else if (type === 3) { // Bedrock
                    dummy.position.set(xPos, 0.5, zPos);
                    dummy.scale.set(1, 2.0, 1);
                    dummy.updateMatrix();
                    rockMesh.setMatrixAt(rIdx++, dummy.matrix);
                }
                else if (type === 2) { // Obstacle (Rock)
                    dummy.position.set(xPos, -0.5, zPos); // Ground under rock
                    dummy.updateMatrix();
                    groundMesh.setMatrixAt(gIdx++, dummy.matrix);
                    dummy.position.set(xPos, 0.5, zPos); // Rock itself
                    dummy.scale.set(1, 1, 1);
                    dummy.updateMatrix();
                    rockMesh.setMatrixAt(rIdx++, dummy.matrix);
                }
                else {
                    // Biomes
                    dummy.position.set(xPos, -0.5, zPos);
                    dummy.updateMatrix();
                    if (type === 4) { // Forest
                        forestMesh.setMatrixAt(fIdx++, dummy.matrix);
                        if (Math.random() < 0.5) { // Trees
                            const tree = this.createVoxelTree();
                            tree.position.set(xPos, 0, zPos);
                            decorGroup.add(tree);
                        }
                        if (Math.random() < 0.08) { // Fallen logs
                            const log = this.createFallenLog();
                            log.position.set(xPos, 0.1, zPos);
                            log.rotation.z = (Math.random() - 0.5) * Math.PI / 4;
                            decorGroup.add(log);
                        }
                    }
                    else if (type === 5) { // Sand
                        sandMesh.setMatrixAt(sIdx++, dummy.matrix);
                        if (Math.random() < 0.05) { // Cactus placeholder
                            const cactus = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.2, 0.4), this.materials.forest);
                            cactus.position.set(xPos, 0.6, zPos);
                            decorGroup.add(cactus);
                        }
                    }
                    else if (type === 6) { // Snow
                        snowMesh.setMatrixAt(snIdx++, dummy.matrix);
                    }
                    else { // Default Grass
                        groundMesh.setMatrixAt(gIdx++, dummy.matrix);
                        if (Math.random() < 0.15) {
                            const g = this.createGrassBlade();
                            g.position.set(xPos + (Math.random() - 0.5) * 0.5, 0, zPos + (Math.random() - 0.5) * 0.5);
                            decorGroup.add(g);
                        }
                        if (Math.random() < 0.03) {
                            const flower = this.createVoxelFlower();
                            flower.position.set(xPos + (Math.random() - 0.5) * 0.8, 0, zPos + (Math.random() - 0.5) * 0.8);
                            decorGroup.add(flower);
                        }
                        if (Math.random() < 0.01) {
                            const mushroom = this.createMushroom();
                            mushroom.position.set(xPos + (Math.random() - 0.5) * 0.7, 0, zPos + (Math.random() - 0.5) * 0.7);
                            decorGroup.add(mushroom);
                        }
                        if (Math.random() < 0.03) { // Small rocks
                            const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.3, 0), this.materials.stone);
                            rock.position.set(xPos + (Math.random() - 0.5) * 0.6, 0.15, zPos + (Math.random() - 0.5) * 0.6);
                            rock.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
                            rock.scale.set(0.8 + Math.random() * 0.4, 0.8 + Math.random() * 0.4, 0.8 + Math.random() * 0.4);
                            decorGroup.add(rock);
                        }
                    }
                }
            }
        }
        groundMesh.instanceMatrix.needsUpdate = true;
        waterMesh.instanceMatrix.needsUpdate = true;
        rockMesh.instanceMatrix.needsUpdate = true;
        sandMesh.instanceMatrix.needsUpdate = true;
        snowMesh.instanceMatrix.needsUpdate = true;
        forestMesh.instanceMatrix.needsUpdate = true;
        group.add(groundMesh);
        group.add(waterMesh);
        group.add(rockMesh);
        group.add(sandMesh);
        group.add(snowMesh);
        group.add(forestMesh);
        group.add(decorGroup);

        // Add special features for specific chunks
        const chunkCenterX = worldOffsetX + CHUNK_SIZE / 2;
        const chunkCenterZ = worldOffsetZ + CHUNK_SIZE / 2;

        // River features (chunks where x > 45)
        if (worldOffsetX > 45) {
            // Add boat in river
            if (Math.abs(chunkCenterZ - 30) < 12) {
                const boat = this.createBoat();
                boat.position.set(worldOffsetX + 8, -0.3, chunkCenterZ);
                boat.rotation.y = Math.PI / 2;
                group.add(boat);
            }

            // Add Pepe the frog-human hybrid
            if (Math.abs(chunkCenterX - 52) < 3 && Math.abs(chunkCenterZ - 35) < 3) {
                const pepe = this.createPepe();
                pepe.position.set(52, 0, 35);
                group.add(pepe);
            }
        }

        // Add Fireflies per chunk
        for (let i = 0; i < 5; i++) {
            const ff = this.createFirefly();
            ff.position.set(worldOffsetX + Math.random() * 16, 1 + Math.random() * 2, worldOffsetZ + Math.random() * 16);
            group.add(ff);
        }

        return group;
    }
    createPlayerMesh(shape, color) {
        const group = new THREE.Group();
        const colMat = this.getMaterial(color);
        let bodyGeo;
        if (shape === 'cube') {
            // Knight - more detailed armor
            bodyGeo = new THREE.BoxGeometry(0.8, 1.0, 0.6);
            const body = new THREE.Mesh(bodyGeo, colMat);
            body.position.y = 0.5;
            body.castShadow = true;
            group.add(body);

            // Helmet
            const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.4, 0.5), new THREE.MeshStandardMaterial({ color: 0x333333 }));
            helmet.position.set(0, 0.9, 0);
            group.add(helmet);

            // Visor
            const visor = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.15, 0.1), new THREE.MeshStandardMaterial({ color: 0x111111 }));
            visor.position.set(0, 0.85, 0.25);
            group.add(visor);

            // Arms
            const armGeo = new THREE.BoxGeometry(0.2, 0.6, 0.2);
            const leftArm = new THREE.Mesh(armGeo, colMat);
            leftArm.position.set(-0.5, 0.3, 0);
            group.add(leftArm);
            const rightArm = new THREE.Mesh(armGeo, colMat);
            rightArm.position.set(0.5, 0.3, 0);
            group.add(rightArm);

            // Legs
            const legGeo = new THREE.BoxGeometry(0.25, 0.7, 0.25);
            const leftLeg = new THREE.Mesh(legGeo, new THREE.MeshStandardMaterial({ color: 0x222222 }));
            leftLeg.position.set(-0.2, -0.35, 0);
            group.add(leftLeg);
            const rightLeg = new THREE.Mesh(legGeo, new THREE.MeshStandardMaterial({ color: 0x222222 }));
            rightLeg.position.set(0.2, -0.35, 0);
            group.add(rightLeg);
        }
        else if (shape === 'sphere') {
            // Mage - more detailed robes
            const body = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.6, 1.0, 8), colMat);
            body.position.y = 0.5;
            body.castShadow = true;
            group.add(body);

            // Robe bottom
            const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.4, 0.3, 8), new THREE.MeshStandardMaterial({ color: 0x333333 }));
            robe.position.y = 0.15;
            group.add(robe);

            // Hat
            const hatBase = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, 0.4, 8), new THREE.MeshStandardMaterial({ color: 0x550055 }));
            hatBase.position.y = 1.0;
            group.add(hatBase);
            const hatTop = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.6, 8), new THREE.MeshStandardMaterial({ color: 0x550055 }));
            hatTop.position.y = 1.3;
            group.add(hatTop);

            // Staff
            const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.5, 6), new THREE.MeshStandardMaterial({ color: 0x8B4513 }));
            staff.position.set(0.4, 0.75, 0.3);
            staff.rotation.z = Math.PI / 4;
            group.add(staff);

            // Crystal on staff
            const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.1), new THREE.MeshStandardMaterial({ color: 0x00FFFF, emissive: 0x004444 }));
            crystal.position.set(0.4, 1.4, 0.3);
            group.add(crystal);
        }
        else {
            // Rogue - more detailed leather armor
            const body = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 1.0, 8), colMat);
            body.position.y = 0.5;
            body.castShadow = true;
            group.add(body);

            // Hood
            const hood = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2D2D2D }));
            hood.position.set(0, 0.85, -0.1);
            group.add(hood);

            // Belt
            const belt = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.05, 4, 8), new THREE.MeshStandardMaterial({ color: 0x8B4513 }));
            belt.position.y = 0.3;
            belt.rotation.x = Math.PI / 2;
            group.add(belt);

            // Dagger
            const daggerBlade = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.4, 0.05), new THREE.MeshStandardMaterial({ color: 0xC0C0C0 }));
            daggerBlade.position.set(-0.3, 0.4, 0.2);
            daggerBlade.rotation.z = Math.PI / 6;
            group.add(daggerBlade);
            const daggerHandle = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.15, 0.06), new THREE.MeshStandardMaterial({ color: 0x8B4513 }));
            daggerHandle.position.set(-0.3, 0.25, 0.2);
            daggerHandle.rotation.z = Math.PI / 6;
            group.add(daggerHandle);

            // Boots
            const bootGeo = new THREE.BoxGeometry(0.15, 0.3, 0.4);
            const leftBoot = new THREE.Mesh(bootGeo, new THREE.MeshStandardMaterial({ color: 0x2D2D2D }));
            leftBoot.position.set(-0.15, -0.15, 0);
            group.add(leftBoot);
            const rightBoot = new THREE.Mesh(bootGeo, new THREE.MeshStandardMaterial({ color: 0x2D2D2D }));
            rightBoot.position.set(0.15, -0.15, 0);
            group.add(rightBoot);
        }
        return group;
    }
    createFish() {
        const geo = new THREE.BoxGeometry(0.3, 0.15, 0.1);
        const mat = new THREE.MeshStandardMaterial({ color: 0xFF9800 }); // Orange fish
        const mesh = new THREE.Mesh(geo, mat);
        mesh.name = "fish";
        mesh.userData = {
            velocity: new THREE.Vector3((Math.random() - 0.5) * 0.02, 0, (Math.random() - 0.5) * 0.02),
            baseY: -0.5
        };
        return mesh;
    }
    createVoxelTree() {
        const group = new THREE.Group();
        const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.5, 0.4), new THREE.MeshStandardMaterial({ color: 0x5D4037 }));
        trunk.position.y = 0.75;
        const leaves = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 1.2), new THREE.MeshStandardMaterial({ color: 0x388E3C }));
        leaves.position.y = 1.8;
        group.add(trunk);
        group.add(leaves);
        return group;
    }
    createGrassBlade() {
        const geo = new THREE.BoxGeometry(0.05, 0.4, 0.05);
        const mesh = new THREE.Mesh(geo, this.materials.grass);
        return mesh;
    }
    createVoxelFlower() {
        const group = new THREE.Group();
        const stem = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.4, 0.1), this.materials.grass);
        stem.position.y = 0.2;
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.3), new THREE.MeshStandardMaterial({ color: Math.random() > 0.5 ? 0xFFEB3B : 0xE91E63 }));
        head.position.y = 0.45;
        group.add(stem);
        group.add(head);
        return group;
    }
    createMushroom() {
        const group = new THREE.Group();
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.3, 6), new THREE.MeshStandardMaterial({ color: 0xF5F5DC }));
        stem.position.y = 0.15;
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.15, 0.1, 8), new THREE.MeshStandardMaterial({ color: Math.random() > 0.5 ? 0x8B4513 : 0xDC143C }));
        cap.position.y = 0.3;
        group.add(stem);
        group.add(cap);
        return group;
    }
    createFallenLog() {
        const group = new THREE.Group();
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 1.5, 8), this.materials.wood);
        log.rotation.z = Math.PI / 2;
        group.add(log);
        return group;
    }
    createBoat() {
        const group = new THREE.Group();
        // Boat hull
        const hull = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.3, 0.8), this.materials.wood);
        hull.position.y = -0.15;
        group.add(hull);

        // Boat sides
        const side1 = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.4, 0.1), this.materials.wood);
        side1.position.set(0, 0.05, 0.45);
        group.add(side1);
        const side2 = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.4, 0.1), this.materials.wood);
        side2.position.set(0, 0.05, -0.45);
        group.add(side2);

        return group;
    }
    createPepe() {
        const group = new THREE.Group();

        // Body (frog-like)
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.6, 8, 6), new THREE.MeshStandardMaterial({ color: 0x4CAF50 }));
        body.position.y = 0.6;
        group.add(body);

        // Head (human-like)
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), new THREE.MeshStandardMaterial({ color: 0x8BC34A }));
        head.position.y = 1.2;
        group.add(head);

        // Eyes
        const eye1 = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 6), new THREE.MeshStandardMaterial({ color: 0xFFFFFF }));
        eye1.position.set(-0.15, 1.3, 0.4);
        group.add(eye1);
        const eye2 = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 6), new THREE.MeshStandardMaterial({ color: 0xFFFFFF }));
        eye2.position.set(0.15, 1.3, 0.4);
        group.add(eye2);

        // Pupils
        const pupil1 = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6), new THREE.MeshStandardMaterial({ color: 0x000000 }));
        pupil1.position.set(-0.15, 1.3, 0.5);
        group.add(pupil1);
        const pupil2 = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6), new THREE.MeshStandardMaterial({ color: 0x000000 }));
        pupil2.position.set(0.15, 1.3, 0.5);
        group.add(pupil2);

        // Arms (human-like)
        const arm1 = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.8, 6), new THREE.MeshStandardMaterial({ color: 0x4CAF50 }));
        arm1.position.set(-0.5, 0.8, 0);
        arm1.rotation.z = Math.PI / 6;
        group.add(arm1);
        const arm2 = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.8, 6), new THREE.MeshStandardMaterial({ color: 0x4CAF50 }));
        arm2.position.set(0.5, 0.8, 0);
        arm2.rotation.z = -Math.PI / 6;
        group.add(arm2);

        // Legs (frog-like)
        const leg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.6, 6), new THREE.MeshStandardMaterial({ color: 0x4CAF50 }));
        leg1.position.set(-0.3, 0.1, 0);
        group.add(leg1);
        const leg2 = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.6, 6), new THREE.MeshStandardMaterial({ color: 0x4CAF50 }));
        leg2.position.set(0.3, 0.1, 0);
        group.add(leg2);

        // Pepe text above head
        // Note: 3D text is complex, so we'll skip for now and just have the model

        return group;
    }
    createFirefly() {
        const geo = new THREE.BoxGeometry(0.15, 0.15, 0.15);
        const mat = new THREE.MeshStandardMaterial({ color: 0xCDDC39, emissive: 0x444400, emissiveIntensity: 0.5 });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.name = "firefly";
        mesh.userData = {
            velocity: new THREE.Vector3((Math.random() - 0.5) * 0.05, (Math.random() - 0.5) * 0.05, (Math.random() - 0.5) * 0.05),
            baseY: mesh.position.y
        };
        return mesh;
    }
    createBird() {
        const group = new THREE.Group();
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.1), new THREE.MeshBasicMaterial({ color: 0xffffff }));
        const w1 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, 0.3), new THREE.MeshBasicMaterial({ color: 0xeeeeee }));
        w1.position.x = 0.05;
        const w2 = w1.clone();
        w2.position.x = -0.05;
        group.add(body);
        group.add(w1);
        group.add(w2);
        return group;
    }
    createCoinMesh() {
        const geo = new THREE.BoxGeometry(0.4, 0.4, 0.1);
        const coinMat = this.materials.coin.clone(); // Clone to avoid shared state
        const mesh = new THREE.Mesh(geo, coinMat);
        mesh.name = "coin";
        const group = new THREE.Group();
        group.add(mesh);
        return group;
    }
    createHouse() {
        const group = new THREE.Group();
        const base = new THREE.Mesh(new THREE.BoxGeometry(3, 1, 3), this.materials.wood);
        base.position.y = 0.5;
        const roof = new THREE.Mesh(new THREE.ConeGeometry(2.5, 1.5, 4), this.materials.leaves);
        roof.position.y = 1.75;
        group.add(base);
        group.add(roof);
        group.castShadow = true;
        return group;
    }
    createPowerupMesh(type) {
        const group = new THREE.Group();
        let mat = (type === 'speed') ? this.materials.speed : this.materials.magnet;
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), mat);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.05, 4, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
        ring.rotation.x = Math.PI / 2;
        group.add(mesh);
        group.add(ring);
        return group;
    }
    createMobMesh(type) {
        const group = new THREE.Group();
        if (type === 'zombie') {
            const body = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.0, 0.4), this.materials.zombie); // Shirt
            body.position.y = 0.5;
            const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), this.materials.zombieSkin);
            head.position.y = 1.25;
            const lArm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.8, 0.2), this.materials.zombieSkin);
            lArm.position.set(0.4, 0.8, 0.4); // Arms forward
            lArm.rotation.x = -Math.PI / 2;
            const rArm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.8, 0.2), this.materials.zombieSkin);
            rArm.position.set(-0.4, 0.8, 0.4);
            rArm.rotation.x = -Math.PI / 2;
            group.add(body);
            group.add(head);
            group.add(lArm);
            group.add(rArm);
        }
        group.castShadow = true;
        return group;
    }
}
