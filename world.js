// ============================================================
// WORLD / MAP - Blocky Roblox-style tactical map
// ============================================================

class World {
  constructor(scene) {
    this.scene = scene;
    this.obstacles = [];
    this.spawnA = new THREE.Vector3(0, 0, 38);  // Team A (player team) base
    this.spawnB = new THREE.Vector3(0, 0, -38); // Team B base
    this.buyZoneA = { min: new THREE.Vector3(-8, 0, 32), max: new THREE.Vector3(8, 4, 46) };
    this.buyZoneB = { min: new THREE.Vector3(-8, 0, -46), max: new THREE.Vector3(8, 4, -32) };

    this.build();
  }

  build() {
    // Ground
    this.addFloor();

    // Bases
    this.buildBaseA();
    this.buildBaseB();

    // Mid + Lanes
    this.buildMidArea();
    this.buildLeftLane();
    this.buildRightLane();

    // Force field (visual) - handled by game
    this.addAmbientLight();
    this.addSkybox();
    this.addProps();
  }

  addFloor() {
    // Main ground
    const floorGeo = new THREE.PlaneGeometry(100, 100, 20, 20);
    const floorMat = new THREE.MeshLambertMaterial({ color: 0x4a5568 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Grid lines
    const gridHelper = new THREE.GridHelper(100, 50, 0x2d3748, 0x2d3748);
    this.scene.add(gridHelper);

    // Boundary walls (invisible colliders, visible low walls)
    const wallMat = new THREE.MeshLambertMaterial({ color: 0x2d3748 });
    [[-50,0,0], [50,0,0], [0,0,-50], [0,0,50]].forEach(([x,y,z]) => {
      const isX = x !== 0;
      const w = isX ? 2 : 100;
      const d = isX ? 100 : 2;
      const wall = new THREE.Mesh(new THREE.BoxGeometry(w, 8, d), wallMat);
      wall.position.set(x, 4, z);
      this.scene.add(wall);
      this.obstacles.push(wall);
    });
  }

  buildBaseA() {
    // Team A base zone (blue)
    const mat = new THREE.MeshLambertMaterial({ color: 0x1a3a5c });

    // Base floor overlay
    const baseFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(20, 16), mat
    );
    baseFloor.rotation.x = -Math.PI / 2;
    baseFloor.position.set(0, 0.01, 39);
    this.scene.add(baseFloor);

    // Base walls
    this.addBox(0, 2, 47, 20, 4, 2, 0x1a3a5c);   // back wall
    this.addBox(-10, 2, 39, 2, 4, 14, 0x1a3a5c);  // left wall
    this.addBox(10, 2, 39, 2, 4, 14, 0x1a3a5c);   // right wall

    // Spawn marker
    this.addBox(0, 0.05, 39, 6, 0.1, 6, 0x2a5a9c, false);

    // Label (2D text via canvas)
    this.addTextSign('A BASE', 0, 5, 43, 0x3a7bd5);
  }

  buildBaseB() {
    const mat = new THREE.MeshLambertMaterial({ color: 0x5c1a1a });
    const baseFloor = new THREE.Mesh(new THREE.PlaneGeometry(20, 16), mat);
    baseFloor.rotation.x = -Math.PI / 2;
    baseFloor.position.set(0, 0.01, -39);
    this.scene.add(baseFloor);

    this.addBox(0, 2, -47, 20, 4, 2, 0x5c1a1a);
    this.addBox(-10, 2, -39, 2, 4, 14, 0x5c1a1a);
    this.addBox(10, 2, -39, 2, 4, 14, 0x5c1a1a);
    this.addBox(0, 0.05, -39, 6, 0.1, 6, 0x9c2a2a, false);
    this.addTextSign('B BASE', 0, 5, -43, 0xe53935);
  }

  buildMidArea() {
    // Central structure (like mid in Valorant maps)
    const colors = [0x6b7280, 0x4b5563, 0x374151];

    // Central platform
    this.addBox(0, 0.5, 0, 10, 1, 10, 0x6b7280, true);

    // Mid cover boxes
    const covers = [
      [-4, 1, -5, 2, 2, 2],
      [4, 1, -5, 2, 2, 2],
      [-4, 1, 5, 2, 2, 2],
      [4, 1, 5, 2, 2, 2],
      [0, 1, 0, 3, 2, 3],
    ];
    covers.forEach(([x,y,z,w,h,d]) => {
      this.addBox(x, y + 0.5, z, w, h, d, colors[Math.floor(Math.random() * colors.length)]);
    });

    // Mid buildings
    this.addBox(-15, 3, 0, 8, 6, 14, 0x374151);
    this.addBox(15, 3, 0, 8, 6, 14, 0x374151);

    // Windows (just decorative boxes)
    [-1, 1].forEach(side => {
      for (let z = -4; z <= 4; z += 4) {
        const winMat = new THREE.MeshLambertMaterial({
          color: 0x87ceeb, transparent: true, opacity: 0.5
        });
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1, 1.4), winMat);
        win.position.set(side * 19.05, 3, z);
        this.scene.add(win);
      }
    });

    // Walkable ramps into mid buildings
    this.addBox(-11, 0.5, 0, 6, 1, 2, 0x4b5563, true);
    this.addBox(11, 0.5, 0, 6, 1, 2, 0x4b5563, true);
  }

  buildLeftLane() {
    // A-site style lane (left)
    this.addBox(-28, 2, 10, 2, 4, 20, 0x374151); // wall
    this.addBox(-22, 1, 18, 6, 2, 4, 0x6b7280);  // cover
    this.addBox(-28, 1, 0, 4, 2, 4, 0x6b7280);   // cover
    this.addBox(-20, 1, -8, 5, 2, 5, 0x4b5563);  // site box

    // A-site platform
    this.addBox(-25, 0.3, -10, 12, 0.6, 12, 0x5a6678, true);

    // Left corridor wall
    this.addBox(-35, 3, 0, 2, 6, 40, 0x2d3748);
  }

  buildRightLane() {
    // B-site style lane (right)
    this.addBox(28, 2, 10, 2, 4, 20, 0x374151);
    this.addBox(22, 1, 18, 6, 2, 4, 0x6b7280);
    this.addBox(28, 1, 0, 4, 2, 4, 0x6b7280);
    this.addBox(20, 1, -8, 5, 2, 5, 0x4b5563);

    // B-site platform
    this.addBox(25, 0.3, -10, 12, 0.6, 12, 0x5a6678, true);

    // Right corridor wall
    this.addBox(35, 3, 0, 2, 6, 40, 0x2d3748);
  }

  addAmbientLight() {
    const ambient = new THREE.AmbientLight(0xffffff, 0.6);
    this.scene.add(ambient);

    const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
    dirLight.position.set(20, 40, 20);
    dirLight.castShadow = true;
    this.scene.add(dirLight);

    // Team colored point lights at bases
    const blueLight = new THREE.PointLight(0x3a7bd5, 1.5, 20);
    blueLight.position.set(0, 5, 40);
    this.scene.add(blueLight);

    const redLight = new THREE.PointLight(0xe53935, 1.5, 20);
    redLight.position.set(0, 5, -40);
    this.scene.add(redLight);
  }

  addSkybox() {
    // Gradient sky using large sphere
    const skyGeo = new THREE.SphereGeometry(200, 16, 16);
    const skyMat = new THREE.MeshBasicMaterial({
      color: 0x0f1923, side: THREE.BackSide
    });
    const sky = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(sky);

    // Fog
    this.scene.fog = new THREE.Fog(0x0f1923, 40, 90);
  }

  addProps() {
    // Random barrels and crates for cover variety
    const propPositions = [
      [-8, 0, 15], [8, 0, 15], [-8, 0, -15], [8, 0, -15],
      [0, 0, -22], [-12, 0, -22], [12, 0, -22],
      [0, 0, 22], [-12, 0, 22], [12, 0, 22],
    ];

    propPositions.forEach(([x, y, z]) => {
      const isBarrel = Math.random() > 0.5;
      let mesh;
      if (isBarrel) {
        mesh = new THREE.Mesh(
          new THREE.CylinderGeometry(0.3, 0.3, 0.8, 8),
          new THREE.MeshLambertMaterial({ color: 0x8B4513 })
        );
        mesh.position.set(x, 0.4, z);
      } else {
        mesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.8, 0.8, 0.8),
          new THREE.MeshLambertMaterial({ color: 0xd4a76a })
        );
        mesh.position.set(x, 0.4, z);
      }
      this.scene.add(mesh);
      this.obstacles.push(mesh);
    });
  }

  addBox(x, y, z, w, h, d, color, isObstacle = true) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mat = new THREE.MeshLambertMaterial({ color });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    if (isObstacle) this.obstacles.push(mesh);
    return mesh;
  }

  addTextSign(text, x, y, z, color) {
    const canvas = document.createElement('canvas');
    canvas.width = 256; canvas.height = 64;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = `#${color.toString(16).padStart(6, '0')}`;
    ctx.font = 'bold 36px Rajdhani, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(text, 128, 44);
    const tex = new THREE.CanvasTexture(canvas);
    const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(x, y, z);
    sprite.scale.set(4, 1, 1);
    this.scene.add(sprite);
  }

  getObstacles() { return this.obstacles; }

  isInBuyZone(pos, team) {
    const zone = team === 'a' ? this.buyZoneA : this.buyZoneB;
    return pos.x >= zone.min.x && pos.x <= zone.max.x &&
           pos.z >= zone.min.z && pos.z <= zone.max.z;
  }

  // Force field meshes (semi-transparent barriers during buy phase)
  createForceFields() {
    const ffMat = new THREE.MeshBasicMaterial({
      color: 0x3a7bd5, transparent: true, opacity: 0.15,
      side: THREE.DoubleSide
    });

    // A zone force field (block exit)
    const ffA = new THREE.Mesh(new THREE.PlaneGeometry(20, 8), ffMat);
    ffA.position.set(0, 4, 32);
    this.scene.add(ffA);

    const ffMat2 = new THREE.MeshBasicMaterial({
      color: 0xe53935, transparent: true, opacity: 0.15,
      side: THREE.DoubleSide
    });
    const ffB = new THREE.Mesh(new THREE.PlaneGeometry(20, 8), ffMat2.clone());
    ffB.position.set(0, 4, -32);
    this.scene.add(ffB);

    return { ffA, ffB };
  }

  getSpawnPositions(team, count) {
    const base = team === 'a' ? this.spawnA : this.spawnB;
    const positions = [];
    const offsets = [
      [0,0], [-3,2], [3,2], [-3,-2], [3,-2]
    ];
    for (let i = 0; i < count; i++) {
      const off = offsets[i % offsets.length];
      positions.push(new THREE.Vector3(base.x + off[0], 0, base.z + off[1]));
    }
    return positions;
  }

  // Simple AABB collision with obstacles
  checkCollision(pos, radius) {
    const playerBox = new THREE.Box3(
      new THREE.Vector3(pos.x - radius, pos.y, pos.z - radius),
      new THREE.Vector3(pos.x + radius, pos.y + 1.8, pos.z + radius)
    );
    for (const obs of this.obstacles) {
      obs.geometry.computeBoundingBox();
      const obsBox = new THREE.Box3().setFromObject(obs);
      if (playerBox.intersectsBox(obsBox)) return true;
    }
    return false;
  }
}
