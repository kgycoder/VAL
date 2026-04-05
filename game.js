// ============================================================
// MAIN GAME ENGINE
// ============================================================

const GAME_PHASES = { MENU: 'menu', BUY: 'buy', LIVE: 'live', ROUND_END: 'round_end', GAME_OVER: 'game_over' };
const WIN_ROUNDS = 13;
const BUY_DURATION = 10;
const ROUND_DURATION = 100;

class Game {
  constructor() {
    this.phase = GAME_PHASES.MENU;
    this.scoreA = 0;
    this.scoreB = 0;
    this.round = 1;
    this.roundTimer = ROUND_DURATION;
    this.buyTimer = BUY_DURATION;
    this.bots = [];
    this.ui = new UIManager();
    this.particles = [];
    this.muzzleFlashes = [];

    this.setupRenderer();
    this.setupScene();
    this.setupEventListeners();
  }

  setupRenderer() {
    this.canvas = document.getElementById('gameCanvas');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    window.addEventListener('resize', () => {
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      if (this.player) {
        this.player.camera.aspect = window.innerWidth / window.innerHeight;
        this.player.camera.updateProjectionMatrix();
      }
    });
  }

  setupScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0f1923);
  }

  setupEventListeners() {
    document.getElementById('playBtn').addEventListener('click', () => this.startGame());
    document.getElementById('buyClose').addEventListener('click', () => this.endBuyPhase());
    document.getElementById('goReplay').addEventListener('click', () => location.reload());
    document.getElementById('goMenu').addEventListener('click', () => location.reload());

    // Buy category tabs
    document.querySelectorAll('.buy-cat').forEach(cat => {
      cat.addEventListener('click', () => {
        document.querySelectorAll('.buy-cat').forEach(c => c.classList.remove('active'));
        cat.classList.add('active');
        this.ui.populateBuyGrid(cat.dataset.cat, this.player.credits);
      });
    });

    document.addEventListener('buyItem', (e) => this.handleBuyItem(e.detail));

    // Pointer lock
    document.getElementById('lockOverlay').addEventListener('click', () => {
      this.canvas.requestPointerLock();
    });

    document.addEventListener('pointerlockchange', () => {
      const locked = document.pointerLockElement === this.canvas;
      this.ui.showLockOverlay(!locked && this.phase === GAME_PHASES.LIVE);
      if (this.player) this.player.isLocked = locked;
    });
  }

  startGame() {
    document.getElementById('mainMenu').classList.add('hidden');
    document.getElementById('hud').classList.remove('hidden');

    // Build world
    this.world = new World(this.scene);
    this.forceFields = this.world.createForceFields();
    this.forceFields.ffA.visible = false;
    this.forceFields.ffB.visible = false;

    // Create player
    this.player = new Player(this, this.scene);

    // Create bots (4 allies + 5 enemies)
    this.spawnBots();

    // Start first round
    this.startBuyPhase();

    // Start game loop
    this.lastTime = performance.now();
    requestAnimationFrame((t) => this.gameLoop(t));
  }

  spawnBots() {
    this.bots = [];
    const teamASpawns = this.world.getSpawnPositions('a', 4);
    const teamBSpawns = this.world.getSpawnPositions('b', 5);

    const botNames = ['SAGE', 'JETT', 'REYNA', 'OMEN', 'VIPER', 'BREACH', 'RAZE', 'SOVA', 'KILLJOY'];
    let ni = 0;
    teamASpawns.forEach((pos, i) => {
      this.bots.push(new Bot(`${botNames[ni++]}`, 'a', pos, this));
    });
    teamBSpawns.forEach((pos, i) => {
      this.bots.push(new Bot(`${botNames[ni++]}`, 'b', pos, this));
    });
  }

  startBuyPhase() {
    this.phase = GAME_PHASES.BUY;
    this.buyTimer = BUY_DURATION;
    this.ui.updateRound(this.round);

    // Respawn all bots
    const teamASpawns = this.world.getSpawnPositions('a', 4);
    const teamBSpawns = this.world.getSpawnPositions('b', 5);
    let ai = 0, bi = 0;
    this.bots.forEach(bot => {
      if (bot.team === 'a') bot.respawn(teamASpawns[ai++ % 4]);
      else bot.respawn(teamBSpawns[bi++ % 5]);
      bot.state = 'buy';
    });

    // Respawn player
    this.player.respawn(this.world.spawnA.clone());
    this.player.credits += 3000 - (this.round === 1 ? 2200 : 0); // Economy simplified
    if (this.round === 1) this.player.credits = 800;
    this.player.credits = Math.min(9000, this.player.credits);

    // Forcefields
    this.forceFields.ffA.visible = true;
    this.forceFields.ffB.visible = true;

    this.ui.showBuyMenu(this.player.credits, this.round);
    this.ui.showPhaseBanner(`라운드 ${this.round} — 구매 단계`, '#ffe44d');
  }

  endBuyPhase() {
    this.phase = GAME_PHASES.LIVE;
    this.roundTimer = ROUND_DURATION;
    this.forceFields.ffA.visible = false;
    this.forceFields.ffB.visible = false;
    this.bots.forEach(b => { b.state = 'patrol'; });
    this.ui.hideBuyMenu();
    this.ui.showPhaseBanner('전투 개시!', '#ff4655', 1500);
    this.canvas.requestPointerLock();
  }

  handleBuyItem(item) {
    if (item.cost > this.player.credits) return;

    if (item.armorAmount) {
      this.player.armor = Math.min(50, this.player.armor + item.armorAmount);
      this.player.credits -= item.cost;
      this.ui.updateArmor(this.player.armor);
    } else if (item.slot) {
      this.player.buyWeapon(item.id);
      this.player.credits -= item.cost;
    }

    document.getElementById('playerCredits').textContent = `💰 ${this.player.credits}`;
    this.ui.populateBuyGrid(
      document.querySelector('.buy-cat.active').dataset.cat,
      this.player.credits
    );
  }

  gameLoop(timestamp) {
    requestAnimationFrame((t) => this.gameLoop(t));

    const dt = Math.min((timestamp - this.lastTime) / 1000, 0.05);
    this.lastTime = timestamp;

    if (this.phase === GAME_PHASES.LIVE || this.phase === GAME_PHASES.BUY) {
      this.update(dt);
    }

    this.renderer.render(this.scene, this.player ? this.player.camera : new THREE.PerspectiveCamera());
  }

  update(dt) {
    if (this.phase === GAME_PHASES.BUY) {
      this.buyTimer -= dt;
      this.ui.updateBuyTimer(Math.ceil(this.buyTimer));
      if (this.buyTimer <= 0) this.endBuyPhase();
      if (this.player) this.player.update(dt);
      this.updateMinimap();
      return;
    }

    // Round timer
    this.roundTimer -= dt;
    this.ui.updateTimer(this.roundTimer);

    // Time up -> T wins (team B)
    if (this.roundTimer <= 0) {
      this.endRound('b');
      return;
    }

    // Player update
    if (this.player) this.player.update(dt);

    // Bot update
    this.bots.forEach(b => b.update(dt, this.player, this.bots));

    // Check round end conditions
    this.checkRoundEnd();

    // Particles
    this.updateParticles(dt);

    // Minimap
    this.updateMinimap();
  }

  checkRoundEnd() {
    if (this.phase !== GAME_PHASES.LIVE) return;

    const teamAAlive = this.bots.filter(b => b.team === 'a' && b.alive).length;
    const teamBAlive = this.bots.filter(b => b.team === 'b' && b.alive).length;
    const playerAlive = this.player && this.player.alive;

    // All of team A (player + bots) dead -> team B wins round
    if (!playerAlive && teamAAlive === 0) {
      this.endRound('b');
    }
    // All of team B dead -> team A wins round
    else if (teamBAlive === 0) {
      this.endRound('a');
    }
  }

  endRound(winner) {
    if (this.phase === GAME_PHASES.ROUND_END || this.phase === GAME_PHASES.GAME_OVER) return;
    this.phase = GAME_PHASES.ROUND_END;

    if (winner === 'a') {
      this.scoreA++;
      this.ui.showRoundResult('아군 승리!', '#3a7bd5');
      this.player.credits += 3000;
    } else {
      this.scoreB++;
      this.ui.showRoundResult('적군 승리', '#e53935');
      this.player.credits += 1900;
    }

    this.ui.updateScore(this.scoreA, this.scoreB);
    this.round++;

    // Check game over
    if (this.scoreA >= WIN_ROUNDS || this.scoreB >= WIN_ROUNDS) {
      setTimeout(() => this.endGame(), 3000);
      return;
    }

    // Next round
    setTimeout(() => {
      this.ui.hideDeath();
      this.startBuyPhase();
    }, 3000);
  }

  endGame() {
    this.phase = GAME_PHASES.GAME_OVER;
    document.exitPointerLock();
    this.ui.showGameOver(this.scoreA > this.scoreB, this.scoreA, this.scoreB);
  }

  onBotDied(bot) {
    // Award economy on kill (enemy kills)
    if (bot.team === 'b') {
      this.player.credits += 200;
    }
  }

  addKillFeed(killer, victim, weapon) {
    this.ui.addKillFeed(killer, victim, weapon);
  }

  spawnMuzzleFlash(pos) {
    const geo = new THREE.SphereGeometry(0.12, 6, 6);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffe44d });
    const flash = new THREE.Mesh(geo, mat);
    flash.position.copy(pos);
    this.scene.add(flash);
    this.muzzleFlashes.push({ mesh: flash, life: 0.06 });

    // Bullet hole particle
    for (let i = 0; i < 4; i++) {
      const p = new THREE.Mesh(
        new THREE.SphereGeometry(0.04, 4, 4),
        new THREE.MeshBasicMaterial({ color: 0xff8c00 })
      );
      p.position.copy(pos);
      const vel = new THREE.Vector3((Math.random()-0.5)*3, Math.random()*3, (Math.random()-0.5)*3);
      this.scene.add(p);
      this.particles.push({ mesh: p, vel, life: 0.4 });
    }
  }

  updateParticles(dt) {
    // Muzzle flashes
    this.muzzleFlashes = this.muzzleFlashes.filter(f => {
      f.life -= dt;
      if (f.life <= 0) { this.scene.remove(f.mesh); return false; }
      return true;
    });

    // Particles
    this.particles = this.particles.filter(p => {
      p.life -= dt;
      p.vel.y -= 10 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.material.opacity = p.life * 2;
      if (p.life <= 0) { this.scene.remove(p.mesh); return false; }
      return true;
    });
  }

  updateMinimap() {
    this.ui.updateMinimap(this.player, this.bots);
    // Scoreboard
    if (document.getElementById('scoreboard').style.display !== 'none') {
      const all = [
        { name: '나 (YOU)', team: 'a', isPlayer: true, kills: this.player.kills, deaths: this.player.deaths, assists: 0 },
        ...this.bots.map(b => ({ name: b.id, team: b.team, isPlayer: false, kills: b.kills, deaths: b.deaths, assists: b.assists }))
      ];
      this.ui.updateScoreboard(all);
    }
  }
}

// ============================================================
// PLAYER
// ============================================================
class Player {
  constructor(game, scene) {
    this.game = game;
    this.scene = scene;
    this.alive = true;
    this.health = 100;
    this.armor = 0;
    this.credits = 800;
    this.kills = 0;
    this.deaths = 0;
    this.isLocked = false;
    this.isADS = false;

    // Weapons
    this.weapons = {
      1: null,    // primary
      2: 'classic', // secondary (always have classic)
      3: 'knife'    // melee
    };
    this.currentSlot = 2;
    this.currentWeaponId = 'classic';
    this.magAmmo = WEAPONS['classic'].magSize;
    this.reserveAmmo = WEAPONS['classic'].reserveAmmo;
    this.reloading = false;
    this.fireTimer = 0;
    this.reloadTimer = 0;

    // Movement
    this.yaw = 0;
    this.pitch = 0;
    this.velocity = new THREE.Vector3();
    this.onGround = true;
    this.isMoving = false;
    this.currentSpread = WEAPONS['classic'].spread;

    // Setup camera
    this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.05, 200);
    this.camera.position.set(0, 1.7, 38);
    scene.add(this.camera);

    // View model (weapon in hand)
    this.viewModel = new THREE.Group();
    this.camera.add(this.viewModel);
    scene.add(this.camera);
    this.updateViewModel();

    // Player hitbox (for bots to shoot)
    this.hitBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 1.6, 0.4),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    this.hitBody.position.copy(this.camera.position);
    this.hitBody.position.y -= 0.7;
    scene.add(this.hitBody);

    this.headHitBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 0.4, 0.4),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    this.headHitBox.userData.isHead = true;
    scene.add(this.headHitBox);

    this.setupInput();
    game.ui.updateAmmo(this.magAmmo, this.reserveAmmo);
    game.ui.updateWeaponName(WEAPONS[this.currentWeaponId].name);
  }

  setupInput() {
    this.keys = {};
    this.mouseLeft = false;
    this.mouseRight = false;

    document.addEventListener('keydown', (e) => {
      this.keys[e.code] = true;

      if (e.code === 'KeyR' && this.alive && !this.reloading) this.startReload();
      if (e.code === 'Digit1') this.switchWeapon(1);
      if (e.code === 'Digit2') this.switchWeapon(2);
      if (e.code === 'Digit3') this.switchWeapon(3);
      if (e.code === 'Tab') {
        e.preventDefault();
        this.game.ui.showScoreboard(true);
        this.game.ui.updateScoreboard([
          { name: '나 (YOU)', team:'a', isPlayer:true, kills:this.kills, deaths:this.deaths, assists:0 },
          ...this.game.bots.map(b => ({ name:b.id, team:b.team, isPlayer:false, kills:b.kills, deaths:b.deaths, assists:b.assists }))
        ]);
      }
      if (e.code === 'KeyB' && this.game.phase === GAME_PHASES.BUY) {
        this.game.endBuyPhase();
      }
    });

    document.addEventListener('keyup', (e) => {
      delete this.keys[e.code];
      if (e.code === 'Tab') this.game.ui.showScoreboard(false);
    });

    document.addEventListener('mousedown', (e) => {
      if (!this.isLocked) return;
      if (e.button === 0) this.mouseLeft = true;
      if (e.button === 2) { this.mouseRight = true; this.startADS(); }
    });

    document.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouseLeft = false;
      if (e.button === 2) { this.mouseRight = false; this.stopADS(); }
    });

    document.addEventListener('mousemove', (e) => {
      if (!this.isLocked) return;
      const sens = 0.002;
      this.yaw   -= e.movementX * sens;
      this.pitch -= e.movementY * sens;
      this.pitch = Math.max(-Math.PI/2.5, Math.min(Math.PI/2.5, this.pitch));
    });

    document.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  update(dt) {
    if (!this.alive) return;

    this.fireTimer -= dt;

    // Movement
    const speed = 5.0;
    const moveDir = new THREE.Vector3();

    if (this.keys['KeyW']) moveDir.z -= 1;
    if (this.keys['KeyS']) moveDir.z += 1;
    if (this.keys['KeyA']) moveDir.x -= 1;
    if (this.keys['KeyD']) moveDir.x += 1;

    this.isMoving = moveDir.lengthSq() > 0;

    if (this.isMoving) {
      moveDir.normalize();
      const angle = this.yaw;
      const worldMove = new THREE.Vector3(
        moveDir.x * Math.cos(angle) + moveDir.z * Math.sin(angle),
        0,
        -moveDir.x * Math.sin(angle) + moveDir.z * Math.cos(angle)
      );

      // Reduce spread while standing still; increase while moving
      const weapon = WEAPONS[this.currentWeaponId];
      const movePenalty = weapon.movePenalty || 0.05;
      this.currentSpread = weapon.spread + movePenalty;

      this.camera.position.addScaledVector(worldMove, speed * dt);

      // Head bob
      const bobY = Math.sin(performance.now() * 0.007) * 0.04;
      const bobX = Math.sin(performance.now() * 0.0035) * 0.02;
      this.camera.position.y = 1.7 + bobY;
      this.viewModel.position.x = 0.2 + bobX * 0.3;
      this.viewModel.position.y = -0.3 + bobY * 0.5;
    } else {
      const weapon = WEAPONS[this.currentWeaponId];
      this.currentSpread = weapon.spread;
      this.camera.position.y = 1.7;
    }

    // Jump
    if (this.keys['Space'] && this.onGround) {
      this.velocity.y = 6;
      this.onGround = false;
      this.currentSpread += 0.08;
    }

    // Gravity
    if (!this.onGround) {
      this.velocity.y -= 18 * dt;
      this.camera.position.y += this.velocity.y * dt;
      if (this.camera.position.y <= 1.7) {
        this.camera.position.y = 1.7;
        this.onGround = true;
        this.velocity.y = 0;
      }
    }

    // Boundary / collision
    const newPos = this.camera.position.clone();
    newPos.y = 0;
    if (this.game.world.checkCollision(newPos, 0.4)) {
      this.camera.position.x -= (moveDir.x * Math.cos(this.yaw) + moveDir.z * Math.sin(this.yaw)) * speed * dt;
      this.camera.position.z -= (-moveDir.x * Math.sin(this.yaw) + moveDir.z * Math.cos(this.yaw)) * speed * dt;
    }

    // Force field during buy phase
    if (this.game.phase === GAME_PHASES.BUY) {
      if (!this.game.world.isInBuyZone(this.camera.position, 'a')) {
        this.camera.position.z = Math.max(32, this.camera.position.z);
        document.getElementById('forceFieldMsg') && (document.getElementById('forceFieldMsg').style.opacity = '1');
        setTimeout(() => {
          const msg = document.getElementById('forceFieldMsg');
          if (msg) msg.style.opacity = '0';
        }, 1000);
      }
    }

    // Shoot
    const weapon = WEAPONS[this.currentWeaponId];
    if (this.mouseLeft && !this.reloading && this.alive) {
      if (weapon.auto) {
        this.tryShoot();
      } else if (this.fireTimer <= -0.05) { // single shot edge
        this.tryShoot();
      }
    }

    // Auto-reload when mag empty
    if (this.magAmmo === 0 && !this.reloading && this.reserveAmmo > 0) {
      this.startReload();
    }

    // Reload countdown
    if (this.reloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) this.finishReload();
    }

    // Camera rotation
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;

    // ADS FOV interpolation
    const targetFov = this.isADS ? (weapon.adsFov || 55) : 75;
    this.camera.fov += (targetFov - this.camera.fov) * 0.2;
    this.camera.updateProjectionMatrix();

    // Spread indicator on crosshair
    this.game.ui.setCrosshairSpread(this.currentSpread);

    // Update hitboxes
    this.hitBody.position.copy(this.camera.position);
    this.hitBody.position.y -= 0.7;
    this.headHitBox.position.copy(this.camera.position);
    this.headHitBox.position.y -= 0.05;
  }

  tryShoot() {
    const weapon = WEAPONS[this.currentWeaponId];
    if (this.fireTimer > 0 || this.magAmmo <= 0 || weapon.isMelee) return;

    this.magAmmo--;
    this.fireTimer = 1.0 / weapon.fireRate;
    this.game.ui.updateAmmo(this.magAmmo, this.reserveAmmo);

    // Spread
    const spread = this.currentSpread;
    const sx = (Math.random() - 0.5) * spread * 2;
    const sy = (Math.random() - 0.5) * spread * 2;

    // Screen-center raycast
    const dir = new THREE.Vector3(sx, sy, -1);
    dir.applyEuler(this.camera.rotation).normalize();
    const raycaster = new THREE.Raycaster(this.camera.position.clone(), dir, 0, weapon.range || 100);

    // Collect all shootable objects
    const botMeshes = [];
    this.game.bots.forEach(b => {
      if (b.alive) botMeshes.push(b.bodyBox, b.headBox);
    });
    const worldHits = raycaster.intersectObjects(this.game.world.getObstacles(), false);
    const botHits = raycaster.intersectObjects(botMeshes, false);

    let hit = false;
    let isKill = false;

    if (botHits.length > 0) {
      const closest = botHits[0];
      const worldDist = worldHits.length > 0 ? worldHits[0].distance : Infinity;

      if (closest.distance < worldDist) {
        const target = closest.object.userData.owner;
        if (target && target.team === 'b' && target.alive) {
          const isHead = closest.object.userData.isHead;
          const dmg = isHead ? weapon.headDamage : weapon.damage;
          target.takeDamage(dmg, 'player', isHead);
          hit = true;
          isKill = !target.alive;

          // Bullet impact effect
          this.game.spawnMuzzleFlash(closest.point);
        }
      }
    }

    if (!hit && worldHits.length > 0) {
      // Wall impact
      this.game.spawnMuzzleFlash(worldHits[0].point);
    }

    // Muzzle flash on viewmodel
    this.doViewModelKick();

    if (hit) this.game.ui.showHitMarker(isKill);

    // Muzzle flash at barrel tip
    const muzzlePos = new THREE.Vector3(0, -0.28, -0.6);
    muzzlePos.applyMatrix4(this.camera.matrixWorld);
    this.game.spawnMuzzleFlash(muzzlePos);
  }

  doViewModelKick() {
    // Recoil animation on view model
    this.viewModel.position.z += 0.04;
    this.viewModel.rotation.x -= 0.06;
    setTimeout(() => {
      this.viewModel.position.z = 0;
      this.viewModel.rotation.x = 0;
    }, 80);
  }

  startReload() {
    const weapon = WEAPONS[this.currentWeaponId];
    if (weapon.isMelee || this.reloading || this.reserveAmmo <= 0) return;
    if (this.magAmmo === weapon.magSize) return;
    this.reloading = true;
    this.reloadTimer = weapon.reloadTime;
    this.game.ui.showReload(true);
  }

  finishReload() {
    const weapon = WEAPONS[this.currentWeaponId];
    const needed = weapon.magSize - this.magAmmo;
    const take = Math.min(needed, this.reserveAmmo);
    this.magAmmo += take;
    this.reserveAmmo -= take;
    this.reloading = false;
    this.game.ui.showReload(false);
    this.game.ui.updateAmmo(this.magAmmo, this.reserveAmmo);
  }

  switchWeapon(slot) {
    let wid = null;
    if (slot === 1 && this.weapons[1]) wid = this.weapons[1];
    else if (slot === 2) wid = this.weapons[2];
    else if (slot === 3) wid = this.weapons[3];
    if (!wid || wid === this.currentWeaponId) return;

    this.currentSlot = slot;
    this.currentWeaponId = wid;
    const weapon = WEAPONS[wid];
    this.magAmmo = weapon.magSize;
    this.reserveAmmo = weapon.reserveAmmo;
    this.reloading = false;
    this.fireTimer = 0.3; // draw time
    this.game.ui.updateAmmo(this.magAmmo, this.reserveAmmo);
    this.game.ui.updateWeaponName(weapon.name);
    this.game.ui.updateSlots(slot);
    this.updateViewModel();
    this.stopADS();
  }

  buyWeapon(weaponId) {
    const w = WEAPONS[weaponId];
    this.weapons[w.slot] = weaponId;
    this.switchWeapon(w.slot);
  }

  startADS() {
    const weapon = WEAPONS[this.currentWeaponId];
    if (!weapon.adsAvailable) return;
    this.isADS = true;
    this.viewModel.position.set(0, -0.26, -0.35);
  }

  stopADS() {
    this.isADS = false;
    this.viewModel.position.set(0.2, -0.3, -0.4);
  }

  updateViewModel() {
    // Clear old
    while (this.viewModel.children.length) this.viewModel.remove(this.viewModel.children[0]);

    const wMesh = createWeaponMesh(this.currentWeaponId, this.scene);
    if (wMesh) {
      this.viewModel.add(wMesh);
      // Right-hand view model position
      this.viewModel.position.set(0.2, -0.3, -0.4);
      this.viewModel.scale.setScalar(1.2);
    }
  }

  takeDamage(amount, killerId, isHead = false) {
    if (!this.alive) return;

    if (this.armor > 0) {
      const abs = Math.min(this.armor, amount * 0.3);
      this.armor -= abs;
      amount -= abs;
      this.game.ui.updateArmor(this.armor);
    }

    this.health -= amount;
    this.game.ui.updateHealth(this.health);
    this.game.ui.showDamageVignette();

    if (this.health <= 0) {
      this.die(killerId);
    }
  }

  die(killerId) {
    this.alive = false;
    this.health = 0;
    this.deaths++;
    document.exitPointerLock();

    const killer = this.game.bots.find(b => b.id === killerId) || { id: killerId };
    this.game.addKillFeed(killer.id, '플레이어', killer.weaponId || '?');
    if (killer.kills !== undefined) killer.kills++;

    this.game.ui.showDeath(killer.id);
    this.game.checkRoundEnd && this.game.checkRoundEnd();
  }

  respawn(pos) {
    this.alive = true;
    this.health = 100;
    this.armor = 0;
    this.camera.position.copy(pos);
    this.camera.position.y = 1.7;
    this.magAmmo = WEAPONS[this.currentWeaponId].magSize;
    this.reserveAmmo = WEAPONS[this.currentWeaponId].reserveAmmo;
    this.reloading = false;
    this.fireTimer = 0;
    this.game.ui.updateHealth(100);
    this.game.ui.updateArmor(0);
    this.game.ui.updateAmmo(this.magAmmo, this.reserveAmmo);
    this.game.ui.hideDeath();
  }
}

// ============================================================
// BOOT
// ============================================================
window.addEventListener('load', () => {
  window.gameInstance = new Game();
});
