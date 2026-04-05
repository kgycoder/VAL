// ============================================================
// WEAPONS SYSTEM
// ============================================================
const WEAPONS = {
  // === PRIMARY ===
  vandal: {
    name: 'VANDAL', slot: 1, cost: 2900,
    damage: 40, headDamage: 160,
    magSize: 25, reserveAmmo: 75,
    fireRate: 9.75, // rounds per second
    reloadTime: 2.5,
    range: 80, spread: 0.015,
    movePenalty: 0.06,
    adsAvailable: true, adsFov: 50,
    auto: true,
    color: 0x8B7355
  },
  phantom: {
    name: 'PHANTOM', slot: 1, cost: 2900,
    damage: 35, headDamage: 140,
    magSize: 30, reserveAmmo: 90,
    fireRate: 11,
    reloadTime: 2.5,
    range: 70, spread: 0.01,
    movePenalty: 0.04,
    adsAvailable: true, adsFov: 50,
    auto: true,
    color: 0x2a4a6b
  },
  operator: {
    name: 'OPERATOR', slot: 1, cost: 4700,
    damage: 150, headDamage: 255,
    magSize: 5, reserveAmmo: 20,
    fireRate: 0.75,
    reloadTime: 3.7,
    range: 200, spread: 0.0,
    movePenalty: 0.3,
    adsAvailable: true, adsFov: 20,
    auto: false,
    color: 0x1a1a2e
  },
  guardian: {
    name: 'GUARDIAN', slot: 1, cost: 2250,
    damage: 65, headDamage: 195,
    magSize: 12, reserveAmmo: 36,
    fireRate: 4.75,
    reloadTime: 2.5,
    range: 100, spread: 0.005,
    movePenalty: 0.12,
    adsAvailable: true, adsFov: 45,
    auto: false,
    color: 0x556b2f
  },
  // === SECONDARY ===
  classic: {
    name: 'CLASSIC', slot: 2, cost: 0,
    damage: 26, headDamage: 78,
    magSize: 12, reserveAmmo: 36,
    fireRate: 6.75,
    reloadTime: 1.75,
    range: 35, spread: 0.03,
    movePenalty: 0.02,
    adsAvailable: false,
    auto: false,
    color: 0x808080
  },
  sheriff: {
    name: 'SHERIFF', slot: 2, cost: 800,
    damage: 55, headDamage: 145,
    magSize: 6, reserveAmmo: 24,
    fireRate: 4.0,
    reloadTime: 2.25,
    range: 50, spread: 0.02,
    movePenalty: 0.1,
    adsAvailable: true, adsFov: 55,
    auto: false,
    color: 0xC0A060
  },
  // === MELEE ===
  knife: {
    name: 'KNIFE', slot: 3, cost: 0,
    damage: 50, headDamage: 50,
    magSize: 1, reserveAmmo: 1,
    fireRate: 2.0,
    reloadTime: 0,
    range: 2.5, spread: 0,
    movePenalty: 0,
    adsAvailable: false,
    auto: false,
    isMelee: true,
    color: 0xCCCCCC
  }
};

// Weapon shop categories
const SHOP_ITEMS = {
  rifles: [
    { id: 'vandal',   ...WEAPONS.vandal   },
    { id: 'phantom',  ...WEAPONS.phantom  },
    { id: 'operator', ...WEAPONS.operator },
    { id: 'guardian', ...WEAPONS.guardian }
  ],
  pistols: [
    { id: 'classic',  ...WEAPONS.classic  },
    { id: 'sheriff',  ...WEAPONS.sheriff  }
  ],
  armor: [
    { id: 'light_armor',  name: 'LIGHT ARMOR',  cost: 400, armorAmount: 25  },
    { id: 'heavy_armor',  name: 'HEAVY ARMOR',  cost: 1000, armorAmount: 50 }
  ]
};

// Create a 3D weapon mesh (Roblox-style blocky)
function createWeaponMesh(weaponId, scene) {
  const w = WEAPONS[weaponId];
  if (!w) return null;
  const group = new THREE.Group();

  if (w.isMelee) {
    // Knife
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.04, 0.3),
      new THREE.MeshLambertMaterial({ color: 0xDDDDDD })
    );
    blade.position.set(0, 0, -0.15);
    const handle = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.05, 0.12),
      new THREE.MeshLambertMaterial({ color: 0x4a3020 })
    );
    handle.position.set(0, 0, 0.06);
    group.add(blade, handle);
  } else {
    // Body
    const bodyGeo = new THREE.BoxGeometry(0.06, 0.1, 0.5);
    const body = new THREE.Mesh(bodyGeo, new THREE.MeshLambertMaterial({ color: w.color }));

    // Barrel
    const barrel = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.04, 0.28),
      new THREE.MeshLambertMaterial({ color: 0x222222 })
    );
    barrel.position.set(0, 0.035, -0.36);

    // Grip
    const grip = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.12, 0.06),
      new THREE.MeshLambertMaterial({ color: 0x1a1a1a })
    );
    grip.position.set(0, -0.1, 0.05);

    // Magazine
    const mag = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.1, 0.07),
      new THREE.MeshLambertMaterial({ color: 0x333333 })
    );
    mag.position.set(0, -0.1, -0.05);

    // Stock (rifles only)
    if (w.slot === 1) {
      const stock = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, 0.07, 0.16),
        new THREE.MeshLambertMaterial({ color: w.color })
      );
      stock.position.set(0, -0.015, 0.28);
      group.add(stock);
    }

    // Scope (operator)
    if (weaponId === 'operator') {
      const scope = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.025, 0.2, 8),
        new THREE.MeshLambertMaterial({ color: 0x111111 })
      );
      scope.rotation.x = Math.PI / 2;
      scope.position.set(0, 0.085, -0.05);
      group.add(scope);
    }

    group.add(body, barrel, grip, mag);
  }

  return group;
}
