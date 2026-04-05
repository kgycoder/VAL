// ============================================================
// UI MANAGER
// ============================================================

class UIManager {
  constructor() {
    this.killFeedEntries = [];
    this.hitMarkerTimeout = null;
  }

  updateHealth(hp, maxHp = 100) {
    const pct = Math.max(0, hp / maxHp) * 100;
    document.getElementById('healthFill').style.width = pct + '%';
    document.getElementById('healthNum').textContent = Math.max(0, Math.round(hp));
  }

  updateArmor(armor, maxArmor = 50) {
    const pct = Math.max(0, armor / maxArmor) * 100;
    document.getElementById('armorFill').style.width = pct + '%';
    document.getElementById('armorNum').textContent = Math.max(0, Math.round(armor));
  }

  updateAmmo(mag, reserve) {
    document.getElementById('magAmmo').textContent = mag;
    document.getElementById('reserveAmmo').textContent = reserve;
    // Red when low
    document.getElementById('magAmmo').style.color = mag <= 5 ? '#ff4655' : '';
  }

  updateWeaponName(name) {
    document.getElementById('weaponName').textContent = name;
  }

  updateSlots(activeSlot) {
    for (let i = 1; i <= 3; i++) {
      document.getElementById('slot' + i).classList.toggle('active', i === activeSlot);
    }
  }

  updateScore(a, b) {
    document.getElementById('scoreA').textContent = a;
    document.getElementById('scoreB').textContent = b;
  }

  updateRound(round) {
    document.getElementById('roundNum').textContent = `ROUND ${round}`;
  }

  updateTimer(seconds) {
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = Math.floor(seconds % 60).toString().padStart(2, '0');
    document.getElementById('roundTimer').textContent = `${m}:${s}`;
    document.getElementById('roundTimer').style.color = seconds <= 10 ? '#ff4655' : '';
  }

  showHitMarker(isKill = false) {
    const hm = document.getElementById('hitMarker');
    hm.textContent = isKill ? '✕' : '×';
    hm.style.color = isKill ? '#ffe44d' : '#ff4655';
    hm.classList.remove('hidden');
    clearTimeout(this.hitMarkerTimeout);
    this.hitMarkerTimeout = setTimeout(() => hm.classList.add('hidden'), 150);
  }

  addKillFeed(killer, victim, weapon) {
    const feed = document.getElementById('killFeed');
    const entry = document.createElement('div');
    entry.className = 'kill-entry';
    entry.innerHTML = `<span class="killer">${killer}</span> <span class="weapon-icon">⚡</span> <span class="victim">${victim}</span>`;
    feed.appendChild(entry);
    setTimeout(() => entry.remove(), 3500);
    // Limit feed
    while (feed.children.length > 5) feed.removeChild(feed.firstChild);
  }

  showReload(show) {
    document.getElementById('reloadIndicator').classList.toggle('hidden', !show);
  }

  showPhaseBanner(text, color = '#ececec', duration = 2500) {
    const banner = document.getElementById('phaseBanner');
    banner.textContent = text;
    banner.style.color = color;
    banner.classList.remove('hidden');
    setTimeout(() => banner.classList.add('hidden'), duration);
  }

  showRoundResult(text, color) {
    const el = document.getElementById('roundResult');
    el.textContent = text;
    el.style.color = color;
    el.classList.remove('hidden');
    setTimeout(() => el.classList.add('hidden'), 3000);
  }

  showBuyMenu(credits, round) {
    document.getElementById('buyMenu').classList.remove('hidden');
    document.getElementById('playerCredits').textContent = `💰 ${credits}`;
    document.getElementById('hud').classList.add('hidden');
    this.populateBuyGrid('rifles', credits);
  }

  hideBuyMenu() {
    document.getElementById('buyMenu').classList.add('hidden');
    document.getElementById('hud').classList.remove('hidden');
  }

  populateBuyGrid(category, credits) {
    const grid = document.getElementById('buyGrid');
    grid.innerHTML = '';
    const items = SHOP_ITEMS[category] || [];
    items.forEach(item => {
      const div = document.createElement('div');
      div.className = 'buy-item';
      if (item.cost > credits) div.classList.add('cant-afford');
      div.innerHTML = `
        <div class="buy-item-name">${item.name}</div>
        <div class="buy-item-price">💰 ${item.cost}</div>
        <div class="buy-item-stats">${this.getItemStats(item)}</div>
      `;
      div.addEventListener('click', () => {
        if (item.cost <= credits) {
          document.dispatchEvent(new CustomEvent('buyItem', { detail: item }));
        }
      });
      grid.appendChild(div);
    });
  }

  getItemStats(item) {
    if (item.armorAmount) return `방어력 +${item.armorAmount}`;
    if (item.damage) return `데미지: ${item.damage} | 탄창: ${item.magSize}`;
    return '';
  }

  updateBuyTimer(s) {
    document.getElementById('buyTimer').textContent = s;
    if (s <= 3) document.getElementById('buyTimer').style.color = '#ff4655';
    else document.getElementById('buyTimer').style.color = '';
  }

  showDeath(killerName) {
    const ds = document.getElementById('deathScreen');
    document.getElementById('deathKiller').textContent = killerName ? `사살: ${killerName}` : '';
    ds.classList.remove('hidden');
    document.getElementById('hud').classList.add('hidden');
  }

  hideDeath() {
    document.getElementById('deathScreen').classList.add('hidden');
    document.getElementById('hud').classList.remove('hidden');
  }

  showScoreboard(show) {
    document.getElementById('scoreboard').classList.toggle('hidden', !show);
  }

  updateScoreboard(players) {
    const tbody = document.getElementById('sbBody');
    tbody.innerHTML = '';
    players.sort((a, b) => b.kills - a.kills).forEach(p => {
      const tr = document.createElement('tr');
      tr.className = p.isPlayer ? 'me' : (p.team === 'a' ? '' : 'enemy');
      tr.innerHTML = `
        <td>${p.isPlayer ? '▶ ' : ''}${p.name} <small style="color:#8a9bb0">[${p.team === 'a' ? '내 팀' : '적'}]</small></td>
        <td>${p.kills}</td>
        <td>${p.deaths}</td>
        <td>${p.assists}</td>
        <td>${p.kills * 200 - p.deaths * 50}</td>
      `;
      tbody.appendChild(tr);
    });
  }

  showGameOver(won, scoreA, scoreB) {
    document.getElementById('gameOver').classList.remove('hidden');
    const result = document.getElementById('goResult');
    result.textContent = won ? '승리!' : '패배';
    result.className = 'go-result ' + (won ? 'win' : 'lose');
    document.getElementById('goScore').textContent = `${scoreA} - ${scoreB}`;
    document.getElementById('hud').classList.add('hidden');
    document.getElementById('buyMenu').classList.add('hidden');
  }

  showLockOverlay(show) {
    document.getElementById('lockOverlay').classList.toggle('hidden', !show);
  }

  showDamageVignette() {
    const v = document.getElementById('damageVignette') || this.createVignette();
    v.style.opacity = '1';
    setTimeout(() => v.style.opacity = '0', 200);
  }

  createVignette() {
    const v = document.createElement('div');
    v.id = 'damageVignette';
    v.style.cssText = `
      position:fixed;inset:0;pointer-events:none;z-index:5;
      background:radial-gradient(ellipse at center,transparent 50%,rgba(255,70,85,0.4) 100%);
      opacity:0;transition:opacity 0.1s;
    `;
    document.body.appendChild(v);
    return v;
  }

  // Minimap update
  updateMinimap(player, bots) {
    const canvas = document.getElementById('minimapCanvas');
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    const WORLD = 100; // world is -50 to 50

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(15,25,35,0.9)';
    ctx.fillRect(0, 0, W, H);

    // World to minimap
    const wx = (x) => ((x + WORLD/2) / WORLD) * W;
    const wz = (z) => ((z + WORLD/2) / WORLD) * H;

    // Obstacles simplified
    ctx.fillStyle = 'rgba(80,100,120,0.5)';
    ctx.fillRect(wx(-50),wz(32),wx(20)-wx(0),wz(14)-wz(0));
    ctx.fillRect(wx(-50),wz(-46),wx(20)-wx(0),wz(14)-wz(0));

    // Bots
    bots.forEach(b => {
      if (!b.alive) return;
      ctx.beginPath();
      ctx.arc(wx(b.mesh.position.x), wz(b.mesh.position.z), 4, 0, Math.PI*2);
      ctx.fillStyle = b.team === 'a' ? '#3a7bd5' : '#e53935';
      ctx.fill();
    });

    // Player
    if (player) {
      ctx.beginPath();
      ctx.arc(wx(player.camera.position.x), wz(player.camera.position.z), 5, 0, Math.PI*2);
      ctx.fillStyle = '#4cff91';
      ctx.fill();

      // Direction indicator
      const fwdX = wx(player.camera.position.x) + Math.sin(player.yaw) * 8;
      const fwdZ = wz(player.camera.position.z) + Math.cos(player.yaw) * 8;
      ctx.beginPath();
      ctx.moveTo(wx(player.camera.position.x), wz(player.camera.position.z));
      ctx.lineTo(fwdX, fwdZ);
      ctx.strokeStyle = '#4cff91';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  setCrosshairSpread(spread) {
    const s = Math.min(spread * 500, 20);
    document.documentElement.style.setProperty('--ch-spread', s + 'px');
    const top    = document.querySelector('.ch-top');
    const bottom = document.querySelector('.ch-bottom');
    const left   = document.querySelector('.ch-left');
    const right  = document.querySelector('.ch-right');
    if (top) {
      top.style.top    = `${-8 - s}px`;
      bottom.style.top = `${8 + s}px`;
      left.style.left  = `${-8 - s}px`;
      right.style.left = `${8 + s}px`;
    }
  }
}
