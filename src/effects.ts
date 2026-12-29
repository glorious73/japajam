import * as THREE from 'three';

interface Particle {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
}

interface Burst {
  sprite: THREE.Sprite;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
}

function glowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const context = canvas.getContext('2d')!;
  const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.16, 'rgba(255,255,255,.95)');
  gradient.addColorStop(0.4, 'rgba(255,255,255,.25)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

export class Effects {
  readonly group = new THREE.Group();
  private readonly particles: Particle[] = [];
  private readonly bursts: Burst[] = [];
  private readonly texture = glowTexture();

  constructor(scene: THREE.Scene) {
    scene.add(this.group);
  }

  hit(position: THREE.Vector3, color: number, heavy = false) {
    const count = heavy ? 24 : 13;
    for (let i = 0; i < count; i++) {
      const material = new THREE.MeshBasicMaterial({
        color: i % 3 === 0 ? 0xffffff : color,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const item = new THREE.Mesh(new THREE.TetrahedronGeometry(heavy ? 0.075 : 0.05), material);
      item.position.copy(position);
      const velocity = new THREE.Vector3(
        (Math.random() - 0.5) * (heavy ? 8 : 5),
        Math.random() * (heavy ? 5 : 3.5),
        (Math.random() - 0.5) * (heavy ? 8 : 5),
      );
      this.group.add(item);
      const life = 0.25 + Math.random() * 0.25;
      this.particles.push({ mesh: item, velocity, life, maxLife: life, gravity: 7 });
    }
    this.burst(position, color, heavy ? 2.8 : 1.7, heavy ? 0.28 : 0.18);
  }

  special(position: THREE.Vector3, color: number) {
    this.burst(position, color, 5.5, 0.55);
    for (let i = 0; i < 34; i++) {
      const angle = (i / 34) * Math.PI * 2;
      const material = new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
      const item = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.35, 0.035), material);
      item.position.copy(position);
      item.position.y += Math.random() * 1.8;
      const velocity = new THREE.Vector3(Math.cos(angle) * 3.5, 1 + Math.random() * 2, Math.sin(angle) * 3.5);
      const life = 0.45 + Math.random() * 0.25;
      this.group.add(item);
      this.particles.push({ mesh: item, velocity, life, maxLife: life, gravity: -1 });
    }
  }

  dust(position: THREE.Vector3, color = 0xb99ab5) {
    for (let i = 0; i < 8; i++) {
      const material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.45, depthWrite: false });
      const item = new THREE.Mesh(new THREE.IcosahedronGeometry(0.07 + Math.random() * 0.06, 0), material);
      item.position.copy(position);
      item.position.y += 0.08;
      const velocity = new THREE.Vector3((Math.random() - 0.5) * 2, Math.random() * 0.8, (Math.random() - 0.5) * 2);
      const life = 0.35 + Math.random() * 0.2;
      this.group.add(item);
      this.particles.push({ mesh: item, velocity, life, maxLife: life, gravity: 1 });
    }
  }

  private burst(position: THREE.Vector3, color: number, endScale: number, duration: number) {
    const material = new THREE.SpriteMaterial({
      map: this.texture,
      color,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(material);
    sprite.position.copy(position);
    sprite.scale.setScalar(0.2);
    this.group.add(sprite);
    this.bursts.push({ sprite, life: duration, maxLife: duration, startScale: 0.2, endScale });
  }

  update(delta: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const particle = this.particles[i];
      particle.life -= delta;
      if (particle.life <= 0) {
        this.group.remove(particle.mesh);
        particle.mesh.geometry.dispose();
        (particle.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
        continue;
      }
      particle.velocity.y -= particle.gravity * delta;
      particle.mesh.position.addScaledVector(particle.velocity, delta);
      particle.mesh.rotation.x += delta * 8;
      particle.mesh.rotation.y += delta * 6;
      const opacity = particle.life / particle.maxLife;
      const material = particle.mesh.material as THREE.MeshBasicMaterial;
      material.opacity = opacity;
      particle.mesh.scale.setScalar(0.5 + opacity * 0.5);
    }

    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const burst = this.bursts[i];
      burst.life -= delta;
      if (burst.life <= 0) {
        this.group.remove(burst.sprite);
        burst.sprite.material.dispose();
        this.bursts.splice(i, 1);
        continue;
      }
      const progress = 1 - burst.life / burst.maxLife;
      const scale = THREE.MathUtils.lerp(burst.startScale, burst.endScale, progress);
      burst.sprite.scale.setScalar(scale);
      burst.sprite.material.opacity = 1 - progress;
    }
  }
}
