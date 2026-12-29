import * as THREE from 'three';

const pink = 0xff6f9f;
const cyan = 0x55dffc;

function mesh(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  position: [number, number, number] = [0, 0, 0],
): THREE.Mesh {
  const item = new THREE.Mesh(geometry, material);
  item.position.set(...position);
  item.castShadow = true;
  item.receiveShadow = true;
  return item;
}

function makeLabel(text: string, subtitle = ''): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const context = canvas.getContext('2d')!;
  context.clearRect(0, 0, 512, 256);
  context.textAlign = 'center';
  context.fillStyle = '#fff4d6';
  context.font = 'italic 900 92px Arial';
  context.shadowColor = '#ff6f9f';
  context.shadowBlur = 24;
  context.fillText(text, 256, 125);
  context.shadowBlur = 0;
  context.fillStyle = '#8cecff';
  context.font = '700 25px Arial';
  context.letterSpacing = '8px';
  context.fillText(subtitle, 256, 175);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makeGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const context = canvas.getContext('2d')!;
  const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.18, 'rgba(255,220,190,.8)');
  gradient.addColorStop(0.45, 'rgba(255,130,170,.25)');
  gradient.addColorStop(1, 'rgba(255,100,160,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

export class Arena {
  readonly group = new THREE.Group();
  private readonly petals: THREE.Points;
  private readonly petalPositions: Float32Array;
  private readonly petalSpeeds: Float32Array;
  private readonly lanterns: THREE.PointLight[] = [];

  constructor(private readonly scene: THREE.Scene) {
    scene.background = new THREE.Color(0x11152b);
    scene.fog = new THREE.FogExp2(0x17162d, 0.018);
    this.group.name = 'Neon Sakura Arena';
    scene.add(this.group);

    this.addLighting();
    this.addPlatform();
    this.addTorii();
    this.addScenery();
    this.addSky();

    const count = 240;
    this.petalPositions = new Float32Array(count * 3);
    this.petalSpeeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      this.petalPositions[i * 3] = (Math.random() - 0.5) * 28;
      this.petalPositions[i * 3 + 1] = Math.random() * 12;
      this.petalPositions[i * 3 + 2] = (Math.random() - 0.5) * 24;
      this.petalSpeeds[i] = 0.25 + Math.random() * 0.55;
    }
    const petalGeometry = new THREE.BufferGeometry();
    petalGeometry.setAttribute('position', new THREE.BufferAttribute(this.petalPositions, 3));
    this.petals = new THREE.Points(
      petalGeometry,
      new THREE.PointsMaterial({ color: 0xff9cbd, size: 0.075, transparent: true, opacity: 0.8, depthWrite: false }),
    );
    this.group.add(this.petals);
  }

  private addLighting() {
    const hemisphere = new THREE.HemisphereLight(0xb9c8ff, 0x35172e, 2.1);
    this.scene.add(hemisphere);

    const sun = new THREE.DirectionalLight(0xffd7b0, 3.2);
    sun.position.set(-5, 12, 7);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -12;
    sun.shadow.camera.right = 12;
    sun.shadow.camera.top = 12;
    sun.shadow.camera.bottom = -12;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 35;
    sun.shadow.bias = -0.0004;
    this.scene.add(sun);

    const pinkLight = new THREE.PointLight(pink, 45, 18, 2);
    pinkLight.position.set(-7, 4, -3);
    this.scene.add(pinkLight);
    const blueLight = new THREE.PointLight(cyan, 40, 18, 2);
    blueLight.position.set(7, 4, 2);
    this.scene.add(blueLight);
  }

  private addPlatform() {
    const dark = new THREE.MeshStandardMaterial({ color: 0x171a29, roughness: 0.48, metalness: 0.65 });
    const top = new THREE.MeshStandardMaterial({ color: 0x242438, roughness: 0.62, metalness: 0.35 });
    const edge = new THREE.MeshStandardMaterial({ color: 0x33243e, roughness: 0.4, metalness: 0.7 });
    const glowPink = new THREE.MeshStandardMaterial({ color: pink, emissive: pink, emissiveIntensity: 3 });
    const glowCyan = new THREE.MeshStandardMaterial({ color: cyan, emissive: cyan, emissiveIntensity: 2.5 });

    this.group.add(mesh(new THREE.CylinderGeometry(9.15, 9.5, 0.65, 64), dark, [0, -0.36, 0]));
    this.group.add(mesh(new THREE.CylinderGeometry(8.85, 9.05, 0.14, 64), top, [0, -0.035, 0]));
    this.group.add(mesh(new THREE.CylinderGeometry(9.65, 10.1, 0.22, 64), edge, [0, -0.72, 0]));

    for (const [radius, material] of [[8.55, glowPink], [7.7, glowCyan], [3.2, glowPink]] as const) {
      const ring = mesh(new THREE.TorusGeometry(radius, radius === 7.7 ? 0.018 : 0.035, 8, 128), material, [0, 0.055, 0]);
      ring.rotation.x = Math.PI / 2;
      ring.castShadow = false;
      this.group.add(ring);
    }

    const lineMaterial = new THREE.LineBasicMaterial({ color: 0x776080, transparent: true, opacity: 0.26 });
    const linePoints: THREE.Vector3[] = [];
    for (let i = 0; i < 24; i++) {
      const angle = (i / 24) * Math.PI * 2;
      linePoints.push(
        new THREE.Vector3(Math.cos(angle) * 3.3, 0.045, Math.sin(angle) * 3.3),
        new THREE.Vector3(Math.cos(angle) * 8.4, 0.045, Math.sin(angle) * 8.4),
      );
    }
    this.group.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(linePoints), lineMaterial));

    const emblemMaterial = new THREE.MeshBasicMaterial({
      map: makeLabel('JAPAJAM', 'NEON SAKURA'),
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const emblem = mesh(new THREE.PlaneGeometry(4.6, 2.3), emblemMaterial, [0, 0.06, 0]);
    emblem.rotation.x = -Math.PI / 2;
    emblem.castShadow = false;
    this.group.add(emblem);

    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2;
      const light = mesh(new THREE.BoxGeometry(0.22, 0.035, 0.055), i % 2 ? glowCyan : glowPink, [
        Math.cos(angle) * 8.55,
        0.07,
        Math.sin(angle) * 8.55,
      ]);
      light.rotation.y = -angle;
      light.castShadow = false;
      this.group.add(light);
    }
  }

  private addTorii() {
    const red = new THREE.MeshStandardMaterial({ color: 0xa82f48, roughness: 0.5, metalness: 0.25 });
    const darkRed = new THREE.MeshStandardMaterial({ color: 0x4b1d32, roughness: 0.55, metalness: 0.35 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xffc36b, emissive: 0xff7b45, emissiveIntensity: 1.4 });
    const z = -8.7;

    for (const x of [-3.25, 3.25]) {
      const pillar = mesh(new THREE.CylinderGeometry(0.24, 0.31, 4.8, 8), red, [x, 2.35, z]);
      pillar.rotation.z = x < 0 ? -0.035 : 0.035;
      this.group.add(pillar);
      this.group.add(mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.28, 8), darkRed, [x, 0.14, z]));
    }
    this.group.add(mesh(new THREE.BoxGeometry(8.2, 0.34, 0.55), darkRed, [0, 4.65, z]));
    this.group.add(mesh(new THREE.BoxGeometry(7.25, 0.25, 0.42), red, [0, 3.75, z]));
    this.group.add(mesh(new THREE.BoxGeometry(0.35, 0.85, 0.42), red, [0, 4.15, z]));
    const topGlow = mesh(new THREE.BoxGeometry(8.25, 0.045, 0.58), gold, [0, 4.84, z]);
    topGlow.castShadow = false;
    this.group.add(topGlow);

    const sign = mesh(
      new THREE.PlaneGeometry(2.5, 1.25),
      new THREE.MeshBasicMaterial({ map: makeLabel('JAPAJAM', 'NEON SAKURA'), transparent: true, side: THREE.DoubleSide }),
      [0, 4.12, z + 0.25],
    );
    sign.castShadow = false;
    this.group.add(sign);
  }

  private addScenery() {
    const trunkMaterial = new THREE.MeshStandardMaterial({ color: 0x3b2535, roughness: 1 });
    const leafMaterials = [
      new THREE.MeshStandardMaterial({ color: 0xe85c91, roughness: 0.85, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0xff8eb5, roughness: 0.85, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0xa74c88, roughness: 0.85, flatShading: true }),
    ];
    const treePositions: Array<[number, number, number]> = [
      [-10, 0, -5,], [10, 0, -5], [-11, 0, 3], [11, 0, 4], [-7, 0, -11], [7, 0, -11],
    ];
    treePositions.forEach(([x, y, z], index) => {
      const scale = 0.85 + (index % 3) * 0.15;
      const trunk = mesh(new THREE.CylinderGeometry(0.18 * scale, 0.32 * scale, 3.5 * scale, 7), trunkMaterial, [x, y + 1.65 * scale, z]);
      trunk.rotation.z = (index % 2 ? 1 : -1) * 0.08;
      this.group.add(trunk);
      for (let j = 0; j < 7; j++) {
        const angle = j * 2.4 + index;
        const radius = j === 0 ? 0 : 0.8 + (j % 3) * 0.25;
        const foliage = mesh(
          new THREE.IcosahedronGeometry((0.85 + (j % 2) * 0.25) * scale, 1),
          leafMaterials[j % leafMaterials.length],
          [x + Math.cos(angle) * radius, y + (3.2 + (j % 3) * 0.45) * scale, z + Math.sin(angle) * radius],
        );
        foliage.scale.y = 0.72;
        this.group.add(foliage);
      }
    });

    const paper = new THREE.MeshStandardMaterial({ color: 0xffc29b, emissive: 0xff754f, emissiveIntensity: 2.2, roughness: 0.8 });
    const cap = new THREE.MeshStandardMaterial({ color: 0x241a28, metalness: 0.6, roughness: 0.4 });
    const lanternPositions: Array<[number, number, number]> = [[-6.3, 2.2, -4.5], [6.3, 2.2, -4.5], [-7.2, 2.2, 3.8], [7.2, 2.2, 3.8]];
    lanternPositions.forEach(([x, y, z], index) => {
      this.group.add(mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.85, 12), paper, [x, y, z]));
      this.group.add(mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.09, 12), cap, [x, y + 0.47, z]));
      this.group.add(mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.09, 12), cap, [x, y - 0.47, z]));
      this.group.add(mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.2, 6), cap, [x, y + 1.55, z]));
      if (index < 2) {
        const light = new THREE.PointLight(0xff8a5c, 14, 7, 2);
        light.position.set(x, y, z);
        this.group.add(light);
        this.lanterns.push(light);
      }
    });

    const buildingMaterial = new THREE.MeshStandardMaterial({ color: 0x171827, roughness: 0.9 });
    const windowMaterial = new THREE.MeshBasicMaterial({ color: 0xff9b72 });
    for (let i = 0; i < 18; i++) {
      const x = -20 + i * 2.4;
      const height = 3 + ((i * 7) % 6);
      const z = -17 - (i % 3) * 2;
      this.group.add(mesh(new THREE.BoxGeometry(1.8, height, 2), buildingMaterial, [x, height / 2 - 0.5, z]));
      if (i % 2 === 0) {
        const windowMesh = mesh(new THREE.PlaneGeometry(0.8, 0.12), windowMaterial, [x, height * 0.55, z + 1.01]);
        windowMesh.castShadow = false;
        this.group.add(windowMesh);
      }
    }
  }

  private addSky() {
    const starCount = 420;
    const positions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 25 + Math.random() * 25;
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = 5 + Math.random() * 24;
      positions[i * 3 + 2] = Math.sin(angle) * radius;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.group.add(new THREE.Points(geometry, new THREE.PointsMaterial({ color: 0xdde5ff, size: 0.055, transparent: true, opacity: 0.75 })));

    const moonMaterial = new THREE.MeshBasicMaterial({ color: 0xffe4d5, fog: false });
    const moon = mesh(new THREE.SphereGeometry(1.65, 32, 32), moonMaterial, [-12, 12, -24]);
    moon.castShadow = false;
    this.group.add(moon);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeGlowTexture(), color: 0xff9ab5, transparent: true, opacity: 0.65, depthWrite: false, fog: false }));
    glow.position.copy(moon.position);
    glow.scale.set(8, 8, 1);
    this.group.add(glow);
  }

  update(delta: number, time: number) {
    for (let i = 0; i < this.petalSpeeds.length; i++) {
      this.petalPositions[i * 3 + 1] -= this.petalSpeeds[i] * delta;
      this.petalPositions[i * 3] += Math.sin(time * 0.7 + i) * delta * 0.16;
      if (this.petalPositions[i * 3 + 1] < 0) this.petalPositions[i * 3 + 1] = 11 + Math.random() * 2;
    }
    this.petals.geometry.attributes.position.needsUpdate = true;
    this.lanterns.forEach((light, index) => {
      light.intensity = 13 + Math.sin(time * 3 + index * 2) * 1.5;
    });
  }
}
