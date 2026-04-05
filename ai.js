// ============================================================
// AI SYSTEM - Bot agents for 5v5
// ============================================================

class Bot {
  constructor(id, team, spawnPos, game) {
    this.id = id;
    this.team = team; // 'a' | 'b'
    this.game = game;
    this.alive = true;
    this.health = 100;
    this.armor = 0;

    // Stats
    this.kills = 0;
    this.deaths = 0;
    this.assists = 0;

    // Weapon
    this.weaponId = team === 'b' ? 'vandal' : 'phantom';
    this.weapon = WEAPONS[this.weaponId];
    this.magAmmo = this.weapon.magSize;
    this.reserveAmmo = this.weapon.reserveAmmo;
    this.reloading = false;

    // AI state
    this.state = 'patrol'; // patrol | chase | attack | retreat | buy
    this.target = null;
    this.lastSeen = null;
    this.patrolTarget = null;
    this.fireTimer = 0;
    this.reactionTime = 0.3 + Math.random() * 0.4; // 0.3–0.7s reaction
    this.aimError = 0.04 + Math.random() * 0.08;   // aim accuracy
    this.stuckTimer = 0;
    this.lastPos = new THREE.Vector3();

    // 3D representation (Roblox R6-style)
    this.mesh = this.createRobloxMesh(team);
    this.mesh.position.copy(spawnPos);
    this.mesh.userData.bot = this;
    game.scene.add(this.mesh);

    // Movement
    this.velocity = new THREE.Vector3();
    this.speed = 4.0 + Math.random() * 0.5;
    this.moveDir = new THREE.Vector3();
    this.yaw = Math.random() * Math.PI * 2;
  }

  createRobloxMesh(team) {
    const color = team === 'a' ? 0x3a7bd5 : 0xe53935;
    const skinColor = 0xFFCBA4;
    const group = new THREE.Group();

    const mat   = new THREE.MeshLambertMaterial({ color });
    const skin  = new THREE.MeshLambertMaterial({ color: skinColor });
    const black = new THREE.MeshLambertMaterial({ color: 0x111111 });

    // Torso
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.65, 0.3), mat);
    torso.position.y = 1.05;

    // Head
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.45), skin);
    head.position.y = 1.6;

    // Face (eyes) 
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.05), black);
    eyeL.position.set(-0.1, 1.65, 0.23);
    const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.05), black);
    eyeR.position.set(0.1, 1.65, 0.23);

    // Left Arm
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.6, 0.25), mat);
    armL.position.set(-0.45, 1.05, 0);

    // Right Arm
    const armR = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.6, 0.25), mat);
    armR.position.set(0.45, 1.05, 0);

    // Left Leg
    const legMat = new THREE.MeshLambertMaterial({ color: team === 'a' ? 0x1a4a9a : 0x8b0000 });
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.65, 0.26), legMat);
    legL.position.set(-0.17, 0.35, 0);

    // Right Leg
    const legR = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.65, 0.26), legMat);
    legR.position.set(0.17, 0.35, 0);

    group.add(torso, head, eyeL, eyeR, armL, armR, legL, legR);

    // Held weapon
    const wMesh = createWeaponMesh(this.weaponId, null);
    if (wMesh) {
      wMesh.position.set(0.45, 1.0, -0.3);
      wMesh.rotation.y = Math.PI;
      wMesh.scale.setScalar(0.9);
      group.add(wMesh);
    }

    // Health bar (billboard)
    const hbCanvas = document.createElement('canvas');
    hbCanvas.width = 64; hbCanvas.height = 10;
    this.hbCtx = hbCanvas.getContext('2d');
    this.hbTex = new THREE.CanvasTexture(hbCanvas);
    const hbMat = new THREE.SpriteMaterial({ map: this.hbTex, depthTest: false });
    this.hbSprite = new THREE.Sprite(hbMat);
    this.hbSprite.position.y = 2.1;
    this.hbSprite.scale.set(0.8, 0.12, 1);
    group.add(this.hbSprite);

    this.drawHealthBar();

    // Hitboxes for raycasting
    this.headBox = head;
    this.bodyBox = torso;
    this.headBox.userData.isHead = true;
    this.headBox.userData.owner = this;
    this.bodyBox.userData.owner = this;
    armL.userData.owner = this;
    armR.userData.owner = this;
    legL.userData.owner = this;
    legR.userData.owner = this;

    return group;
  }

  drawHealthBar() {
    const ctx = this.hbCtx;
    const w = 64, h = 10;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#333';
    ctx.fillRect(0, 0, w, h);
    const pct = Math.max(0, this.health / 100);
    ctx.fillStyle = pct > 0.5 ? '#4cff91' : pct > 0.25 ? '#ffe44d' : '#ff4655';
    ctx.fillRect(0, 0, w * pct, h);
    this.hbTex.needsUpdate = true;
  }

  update(dt, player, allBots) {
    if (!this.alive) return;

    this.mesh.rotation.y = this.yaw;

    // Animate arms/legs walking
    const time = performance.now() * 0.003;
    const isMoving = this.velocity.lengthSq() > 0.01;
    const swing = isMoving ? Math.sin(time * 3) * 0.3 : 0;
    // Leg animation (simple) 
    if (this.mesh.children[6]) this.mesh.children[6].rotation.x = swing;
    if (this.mesh.children[7]) this.mesh.children[7].rotation.x = -swing;

    // Face toward target
    if (this.target) {
      const dx = this.target.position.x - this.mesh.position.x;
      const dz = this.target.position.z - this.mesh.position.z;
      this.yaw = Math.atan2(dx, dz);
    }

    // State machine
    this.fireTimer -= dt;

    switch (this.state) {
      case 'buy': break; // handled by game
      case 'patrol': this.doPatrol(dt, player, allBots); break;
      case 'chase':  this.doChase(dt, player, allBots);  break;
      case 'attack': this.doAttack(dt, player, allBots); break;
      case 'retreat':this.doRetreat(dt); break;
    }

    // Apply velocity
    this.mesh.position.addScaledVector(this.velocity, dt);
    this.velocity.set(0, 0, 0);

    // Clamp to ground
    this.mesh.position.y = 0;

    // Stuck detection
    const distMoved = this.mesh.position.distanceTo(this.lastPos);
    if (distMoved < 0.01 && this.state !== 'attack') {
      this.stuckTimer += dt;
      if (this.stuckTimer > 1.5) {
        this.yaw += Math.PI * 0.5 + Math.random() * Math.PI * 0.5;
        this.patrolTarget = null;
        this.stuckTimer = 0;
      }
    } else {
      this.stuckTimer = 0;
    }
    this.lastPos.copy(this.mesh.position);

    // World bounds
    this.mesh.position.x = Math.max(-48, Math.min(48, this.mesh.position.x));
    this.mesh.position.z = Math.max(-48, Math.min(48, this.mesh.position.z));
  }

  doPatrol(dt, player, allBots) {
    // Check if can see player
    const canSee = this.canSeeTarget(player.camera.position);
    if (canSee) {
      this.target = player;
      this.state = 'chase';
      return;
    }

    // Check nearby enemies
    const enemies = this.getVisibleEnemies(allBots);
    if (enemies.length > 0) {
      this.target = { position: enemies[0].mesh.position, isBot: true, bot: enemies[0] };
      this.state = 'chase';
      return;
    }

    // Patrol to random point
    if (!this.patrolTarget || this.mesh.position.distanceTo(this.patrolTarget) < 1.5) {
      this.patrolTarget = this.getPatrolPoint();
    }
    this.moveToward(this.patrolTarget, this.speed * 0.7, dt);
  }

  doChase(dt, player, allBots) {
    if (!this.target) { this.state = 'patrol'; return; }

    const targetPos = this.target.isBot ? this.target.position : player.camera.position;
    const dist = this.mesh.position.distanceTo(targetPos);

    // Attack range check
    const attackRange = this.weapon.isMelee ? 3 : 18;
    if (dist < attackRange) {
      this.state = 'attack';
      return;
    }

    // Lost sight
    const canSee = this.canSeeTarget(targetPos);
    if (!canSee) {
      // Move to last seen
      if (this.lastSeen) {
        this.moveToward(this.lastSeen, this.speed, dt);
        if (this.mesh.position.distanceTo(this.lastSeen) < 2) {
          this.lastSeen = null;
          this.state = 'patrol';
        }
      } else {
        this.state = 'patrol';
      }
      return;
    }

    this.lastSeen = targetPos.clone();
    this.moveToward(targetPos, this.speed, dt);
  }

  doAttack(dt, player, allBots) {
    if (!this.target) { this.state = 'patrol'; return; }

    const targetPos = this.target.isBot ? this.target.bot.mesh.position.clone().add(new THREE.Vector3(0,1.4,0))
                                        : player.camera.position;
    const dist = this.mesh.position.distanceTo(targetPos);

    // Retreat if too close for rifle
    if (dist > 25 && !this.weapon.isMelee) {
      this.state = 'chase';
      return;
    }

    // Strafe while attacking
    const strafeDir = new THREE.Vector3(-Math.sin(this.yaw + Math.PI/2), 0, -Math.cos(this.yaw + Math.PI/2));
    const strafeAmount = Math.sin(performance.now() * 0.001) * this.speed * 0.5;
    this.velocity.addScaledVector(strafeDir, strafeAmount);

    // Fire
    if (this.fireTimer <= 0 && this.magAmmo > 0 && !this.reloading) {
      this.shootAt(targetPos, player, allBots);
      this.fireTimer = 1.0 / this.weapon.fireRate;
    } else if (this.magAmmo === 0 && !this.reloading) {
      this.startReload(dt);
    }

    // Check if target died
    if (this.target.isBot) {
      if (!this.target.bot.alive) { this.target = null; this.state = 'patrol'; }
    }
  }

  doRetreat(dt) {
    // Move away from last known threat
    const away = new THREE.Vector3(
      this.mesh.position.x + Math.sin(this.yaw + Math.PI) * 5,
      0,
      this.mesh.position.z + Math.cos(this.yaw + Math.PI) * 5
    );
    this.moveToward(away, this.speed * 1.2, dt);
    if (this.health > 30) this.state = 'patrol';
  }

  shootAt(targetPos, player, allBots) {
    if (this.magAmmo <= 0 || this.reloading) return;
    this.magAmmo--;

    // Add aim error
    const errorX = (Math.random() - 0.5) * this.aimError * 2;
    const errorY = (Math.random() - 0.5) * this.aimError * 2;
    const dir = targetPos.clone().sub(this.mesh.position.clone().add(new THREE.Vector3(0, 1.5, 0))).normalize();
    dir.x += errorX; dir.y += errorY; dir.normalize();

    // Raycast
    const origin = this.mesh.position.clone().add(new THREE.Vector3(0, 1.5, 0));
    const raycaster = new THREE.Raycaster(origin, dir);

    // Check hit player
    const playerHitObjects = [player.hitBody];
    const playerHits = raycaster.intersectObjects(playerHitObjects, true);
    if (playerHits.length > 0 && playerHits[0].distance < this.weapon.range) {
      const isHead = playerHits[0].object.userData.isHead;
      const dmg = isHead ? this.weapon.headDamage : this.weapon.damage;
      player.takeDamage(dmg, this.id, isHead);
    }

    // Check hit enemy bots (friendly fire OFF for same team)
    allBots.forEach(bot => {
      if (bot.team !== this.team && bot.alive) {
        const hits = raycaster.intersectObjects([bot.bodyBox, bot.headBox], false);
        if (hits.length > 0 && hits[0].distance < this.weapon.range) {
          const isHead = hits[0].object.userData.isHead;
          const dmg = isHead ? this.weapon.headDamage : this.weapon.damage;
          bot.takeDamage(dmg, this);
        }
      }
    });

    // Muzzle flash effect
    this.game.spawnMuzzleFlash(origin);
  }

  startReload(dt) {
    if (this.reloading || this.reserveAmmo <= 0) return;
    this.reloading = true;
    setTimeout(() => {
      if (!this.alive) return;
      const needed = this.weapon.magSize - this.magAmmo;
      const take = Math.min(needed, this.reserveAmmo);
      this.magAmmo += take;
      this.reserveAmmo -= take;
      this.reloading = false;
    }, this.weapon.reloadTime * 1000);
  }

  takeDamage(amount, attacker, isHead = false) {
    if (!this.alive) return;

    // Armor absorbs 30%
    if (this.armor > 0) {
      const absorbed = Math.min(this.armor, amount * 0.3);
      this.armor -= absorbed;
      amount -= absorbed;
    }

    this.health -= amount;
    this.drawHealthBar();

    // React to being shot
    if (this.health <= 0) {
      this.die(attacker);
    } else {
      // Counter-attack attacker
      if (attacker && typeof attacker === 'object' && attacker.team !== this.team) {
        this.target = { position: attacker.mesh.position, isBot: true, bot: attacker };
        this.state = 'attack';
      } else if (attacker === 'player') {
        this.target = this.game.player;
        this.state = 'attack';
      }
      if (this.health < 30) this.state = 'retreat';
    }
  }

  die(killer) {
    this.alive = false;
    this.health = 0;

    // Track kill
    if (killer === 'player') {
      this.game.player.kills++;
      this.game.addKillFeed('플레이어', this.id, this.game.player.currentWeaponId);
    } else if (killer && killer.id) {
      killer.kills++;
      this.game.addKillFeed(killer.id, this.id, killer.weaponId);
    }
    this.deaths++;

    // Death animation - fall over
    this.mesh.rotation.z = Math.PI / 2;
    this.mesh.position.y = -0.4;
    this.hbSprite.visible = false;

    this.game.onBotDied(this);
  }

  respawn(pos) {
    this.alive = true;
    this.health = 100;
    this.armor = 0;
    this.magAmmo = this.weapon.magSize;
    this.reserveAmmo = this.weapon.reserveAmmo;
    this.reloading = false;
    this.state = 'patrol';
    this.target = null;
    this.lastSeen = null;
    this.patrolTarget = null;
    this.mesh.position.copy(pos);
    this.mesh.position.y = 0;
    this.mesh.rotation.z = 0;
    this.hbSprite.visible = true;
    this.drawHealthBar();
  }

  canSeeTarget(targetPos) {
    const origin = this.mesh.position.clone().add(new THREE.Vector3(0, 1.4, 0));
    const dir = targetPos.clone().sub(origin).normalize();
    const dist = this.mesh.position.distanceTo(targetPos);
    if (dist > 30) return false;

    const ray = new THREE.Raycaster(origin, dir, 0, dist);
    const obstacles = this.game.world.getObstacles();
    const hits = ray.intersectObjects(obstacles, false);
    return hits.length === 0 || hits[0].distance >= dist - 0.5;
  }

  getVisibleEnemies(allBots) {
    return allBots.filter(b => {
      if (b.team === this.team || !b.alive) return false;
      return this.canSeeTarget(b.mesh.position.clone().add(new THREE.Vector3(0, 1.2, 0)));
    });
  }

  moveToward(target, speed, dt) {
    const dir = new THREE.Vector3(
      target.x - this.mesh.position.x,
      0,
      target.z - this.mesh.position.z
    );
    if (dir.lengthSq() < 0.01) return;
    dir.normalize();
    this.velocity.addScaledVector(dir, speed);
    this.yaw = Math.atan2(dir.x, dir.z);
  }

  getPatrolPoint() {
    // Patrol toward enemy base area or random
    const side = this.team === 'a' ? 1 : -1;
    return new THREE.Vector3(
      (Math.random() - 0.5) * 60,
      0,
      side * (10 + Math.random() * 20)
    );
  }
}
