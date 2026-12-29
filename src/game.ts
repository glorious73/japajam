import * as THREE from 'three';
import { AudioEngine } from './audio';
import { AttackKind, FighterModel, FighterType } from './character';
import { Effects } from './effects';

export type Difficulty = 'easy' | 'normal' | 'hard';
export type GamePhase = 'menu' | 'countdown' | 'playing' | 'roundEnd' | 'matchEnd' | 'paused';

export interface HudState {
  p1Health: number;
  p2Health: number;
  p1Energy: number;
  p2Energy: number;
  p1Rounds: number;
  p2Rounds: number;
  timer: number;
  round: number;
}

interface GameCallbacks {
  onHUD: (state: HudState) => void;
  onAnnounce: (text: string, small?: boolean) => void;
  onCombo: (side: 1 | 2, count: number) => void;
  onImpact: (heavy: boolean) => void;
  onMatchEnd: (playerWon: boolean, p1Rounds: number, p2Rounds: number) => void;
  onPause: () => void;
}

interface Attack {
  kind: AttackKind;
  elapsed: number;
  duration: number;
  hitAt: number;
  damage: number;
  range: number;
  knockback: number;
  hitStun: number;
  hasHit: boolean;
  queued: AttackKind | null;
}

interface Controls {
  move: THREE.Vector2;
  light: boolean;
  heavy: boolean;
  special: boolean;
  guard: boolean;
  guardPressed: boolean;
  jump: boolean;
  dodge: boolean;
}

const emptyControls = (): Controls => ({
  move: new THREE.Vector2(),
  light: false,
  heavy: false,
  special: false,
  guard: false,
  guardPressed: false,
  jump: false,
  dodge: false,
});

const GROUND_Y = 0.055;
const ARENA_RADIUS = 7.75;

class Fighter {
  model: FighterModel;
  readonly position = new THREE.Vector3();
  readonly velocity = new THREE.Vector3();
  verticalVelocity = 0;
  health = 100;
  energy = 50;
  rounds = 0;
  facing = 0;
  attack: Attack | null = null;
  attackCooldown = 0;
  hitStun = 0;
  guarding = false;
  parryTimer = 0;
  dodgeTimer = 0;
  dodgeCooldown = 0;
  invulnerable = 0;
  comboCount = 0;
  comboTimer = 0;
  aiThink = 0;
  aiGuardTimer = 0;
  aiGuardActive = false;
  aiMove = new THREE.Vector2();
  aiLight = false;
  aiHeavy = false;
  aiSpecial = false;
  aiJump = false;
  aiDodge = false;

  constructor(private readonly scene: THREE.Scene, public type: FighterType) {
    this.model = new FighterModel(type);
    scene.add(this.model.group);
  }

  setType(type: FighterType) {
    if (type === this.type) return;
    this.scene.remove(this.model.group);
    this.type = type;
    this.model = new FighterModel(type);
    this.scene.add(this.model.group);
    this.syncModel(0, 0, emptyControls());
  }

  reset(x: number, z: number) {
    this.position.set(x, GROUND_Y, z);
    this.velocity.set(0, 0, 0);
    this.verticalVelocity = 0;
    this.health = 100;
    this.energy = 50;
    this.attack = null;
    this.attackCooldown = 0;
    this.hitStun = 0;
    this.guarding = false;
    this.parryTimer = 0;
    this.dodgeTimer = 0;
    this.dodgeCooldown = 0;
    this.invulnerable = 0;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.aiThink = 0;
    this.aiGuardTimer = 0;
    this.aiGuardActive = false;
    this.aiMove.set(0, 0);
    this.syncModel(0, 0, emptyControls());
  }

  get grounded() {
    return this.position.y <= GROUND_Y + 0.001;
  }

  get busy() {
    return this.attack !== null || this.hitStun > 0;
  }

  syncModel(delta: number, time: number, controls: Controls) {
    this.model.group.position.copy(this.position);
    this.model.update(delta, time, {
      speed: Math.hypot(this.velocity.x, this.velocity.z),
      guarding: this.guarding,
      attacking: this.attack?.kind ?? null,
      attackProgress: this.attack ? this.attack.elapsed / this.attack.duration : 0,
      hitStun: this.hitStun > 0,
      jumping: !this.grounded,
      dodging: this.dodgeTimer > 0,
      dodgeProgress: this.dodgeTimer > 0 ? 1 - this.dodgeTimer / 0.28 : 0,
    });
    void controls;
  }
}

export class Game {
  private readonly p1: Fighter;
  private readonly p2: Fighter;
  private readonly keys = new Set<string>();
  private readonly pressed = new Set<string>();
  private phase: GamePhase = 'menu';
  private phaseBeforePause: GamePhase = 'playing';
  private playerType: FighterType = 'glorious';
  private difficulty: Difficulty = 'normal';
  private round = 1;
  private timer = 60;
  private countdown = 0;
  private countdownStep = 4;
  private roundEndTimer = 0;
  private roundWinner: Fighter | null = null;
  private hitstop = 0;
  private cameraShake = 0;
  private readonly lookTarget = new THREE.Vector3();
  private readonly desiredCamera = new THREE.Vector3();

  constructor(
    private readonly scene: THREE.Scene,
    private readonly camera: THREE.PerspectiveCamera,
    private readonly audio: AudioEngine,
    private readonly effects: Effects,
    private readonly callbacks: GameCallbacks,
  ) {
    this.p1 = new Fighter(scene, 'glorious');
    this.p2 = new Fighter(scene, 'dolar');
    this.p1.reset(1.2, 1.1);
    this.p2.reset(3.1, -0.8);
    this.p1.facing = Math.atan2(this.p2.position.x - this.p1.position.x, this.p2.position.z - this.p1.position.z);
    this.p2.facing = Math.atan2(this.p1.position.x - this.p2.position.x, this.p1.position.z - this.p2.position.z);
    this.camera.position.set(7.5, 3.8, 10);
    this.lookTarget.set(1.4, 1.25, 0);
    this.camera.lookAt(this.lookTarget);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
  }

  private onKeyDown = (event: KeyboardEvent) => {
    if (['Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyJ', 'KeyK', 'KeyL', 'KeyF'].includes(event.code)) {
      event.preventDefault();
    }
    if (event.code === 'Escape' && !event.repeat) {
      this.callbacks.onPause();
      return;
    }
    this.keys.add(event.code);
    if (!event.repeat) this.pressed.add(event.code);
  };

  private onKeyUp = (event: KeyboardEvent) => {
    this.keys.delete(event.code);
  };

  private onBlur = () => {
    this.keys.clear();
    this.pressed.clear();
  };

  setPlayerType(type: FighterType) {
    this.playerType = type;
    this.p1.setType(type);
    this.p2.setType(type === 'glorious' ? 'dolar' : 'glorious');
    if (this.phase === 'menu') {
      this.p1.reset(1.2, 1.1);
      this.p2.reset(3.1, -0.8);
    }
  }

  setDifficulty(difficulty: Difficulty) {
    this.difficulty = difficulty;
  }

  startMatch() {
    this.audio.unlock();
    this.p1.rounds = 0;
    this.p2.rounds = 0;
    this.round = 1;
    this.startRound();
  }

  private startRound() {
    this.p1.reset(0, 2.25);
    this.p2.reset(0, -2.25);
    this.p1.facing = Math.PI;
    this.p2.facing = 0;
    this.p1.model.group.rotation.y = Math.PI;
    this.p2.model.group.rotation.y = 0;
    this.timer = 60;
    this.countdown = 3.6;
    this.countdownStep = 4;
    this.phase = 'countdown';
    this.roundWinner = null;
    this.hitstop = 0;
    this.callbacks.onAnnounce(`ROUND ${this.round}`, true);
    this.callbacks.onHUD(this.hudState());
  }

  returnToMenu() {
    this.phase = 'menu';
    this.keys.clear();
    this.pressed.clear();
    this.p1.reset(1.2, 1.1);
    this.p2.reset(3.1, -0.8);
    this.p1.facing = Math.atan2(this.p2.position.x - this.p1.position.x, this.p2.position.z - this.p1.position.z);
    this.p2.facing = Math.atan2(this.p1.position.x - this.p2.position.x, this.p1.position.z - this.p2.position.z);
    this.callbacks.onHUD(this.hudState());
  }

  togglePause() {
    if (this.phase === 'paused') {
      this.phase = this.phaseBeforePause;
      this.audio.unlock();
    } else if (this.phase === 'playing' || this.phase === 'countdown' || this.phase === 'roundEnd') {
      this.phaseBeforePause = this.phase;
      this.phase = 'paused';
      this.keys.clear();
    }
  }

  get isPaused() {
    return this.phase === 'paused';
  }

  get inMenu() {
    return this.phase === 'menu';
  }

  private hudState(): HudState {
    return {
      p1Health: this.p1.health,
      p2Health: this.p2.health,
      p1Energy: this.p1.energy,
      p2Energy: this.p2.energy,
      p1Rounds: this.p1.rounds,
      p2Rounds: this.p2.rounds,
      timer: Math.max(0, Math.ceil(this.timer)),
      round: this.round,
    };
  }

  private playerControls(): Controls {
    const controls = emptyControls();
    controls.move.set(
      (this.keys.has('KeyD') ? 1 : 0) - (this.keys.has('KeyA') ? 1 : 0),
      (this.keys.has('KeyS') ? 1 : 0) - (this.keys.has('KeyW') ? 1 : 0),
    );
    if (controls.move.lengthSq() > 1) controls.move.normalize();
    controls.light = this.pressed.has('KeyJ');
    controls.heavy = this.pressed.has('KeyK');
    controls.special = this.pressed.has('KeyL');
    controls.guard = this.keys.has('KeyF');
    controls.guardPressed = this.pressed.has('KeyF');
    controls.jump = this.pressed.has('Space');
    controls.dodge = this.pressed.has('ShiftLeft') || this.pressed.has('ShiftRight');
    return controls;
  }

  private aiControls(delta: number): Controls {
    const controls = emptyControls();
    const settings = {
      easy: { think: 0.48, aggression: 0.38, guard: 0.25, special: 0.12, dodge: 0.05 },
      normal: { think: 0.3, aggression: 0.62, guard: 0.48, special: 0.24, dodge: 0.14 },
      hard: { think: 0.18, aggression: 0.82, guard: 0.72, special: 0.38, dodge: 0.28 },
    }[this.difficulty];
    const distance = this.distance(this.p1, this.p2);
    this.p2.aiThink -= delta;
    this.p2.aiGuardTimer = Math.max(0, this.p2.aiGuardTimer - delta);

    if (this.p2.aiThink <= 0) {
      this.p2.aiThink = settings.think * (0.75 + Math.random() * 0.55);
      const toward = new THREE.Vector2(this.p1.position.x - this.p2.position.x, this.p1.position.z - this.p2.position.z).normalize();
      const strafe = new THREE.Vector2(-toward.y, toward.x).multiplyScalar(Math.random() > 0.5 ? 1 : -1);
      if (distance > 1.35) this.p2.aiMove.copy(toward);
      else if (distance < 0.75 && Math.random() < 0.35) this.p2.aiMove.copy(toward).multiplyScalar(-1);
      else this.p2.aiMove.copy(strafe).multiplyScalar(Math.random() < 0.65 ? 1 : 0);

      if (this.p1.attack && distance < 2.5 && Math.random() < settings.guard) {
        this.p2.aiGuardTimer = 0.3 + Math.random() * 0.25;
      }
      if (this.p1.attack && distance < 2 && Math.random() < settings.dodge) {
        this.p2.aiDodge = true;
        this.p2.aiMove.copy(strafe);
      }
      if (distance < 1.65 && Math.random() < settings.aggression) {
        if (Math.random() < 0.28) this.p2.aiHeavy = true;
        else this.p2.aiLight = true;
      }
      const specialRange = this.p2.type === 'dolar' ? 4.2 : 1.9;
      if (distance < specialRange && this.p2.energy >= 30 && Math.random() < settings.special) this.p2.aiSpecial = true;
      if (distance > 4 && Math.random() < 0.05) this.p2.aiJump = true;
    }

    controls.move.copy(this.p2.aiMove);
    controls.light = this.p2.aiLight;
    controls.heavy = this.p2.aiHeavy;
    controls.special = this.p2.aiSpecial;
    controls.guard = this.p2.aiGuardTimer > 0;
    controls.guardPressed = controls.guard && !this.p2.aiGuardActive;
    this.p2.aiGuardActive = controls.guard;
    controls.jump = this.p2.aiJump;
    controls.dodge = this.p2.aiDodge;
    this.p2.aiLight = false;
    this.p2.aiHeavy = false;
    this.p2.aiSpecial = false;
    this.p2.aiJump = false;
    this.p2.aiDodge = false;
    return controls;
  }

  private distance(a: Fighter, b: Fighter) {
    return Math.hypot(a.position.x - b.position.x, a.position.z - b.position.z);
  }

  private startAttack(fighter: Fighter, kind: AttackKind) {
    if (fighter.busy || fighter.attackCooldown > 0 || !fighter.grounded) return;
    if (kind === 'special' && fighter.energy < 30) return;
    const definitions = {
      light: { duration: 0.42, hitAt: 0.17, damage: 6, range: 1.5, knockback: 2.2, hitStun: 0.24 },
      heavy: { duration: 0.72, hitAt: 0.35, damage: 13, range: 1.8, knockback: 5.2, hitStun: 0.46 },
      special: fighter.type === 'glorious'
        ? { duration: 0.9, hitAt: 0.36, damage: 22, range: 2.15, knockback: 7, hitStun: 0.62 }
        : { duration: 0.95, hitAt: 0.4, damage: 17, range: 4.4, knockback: 6, hitStun: 0.55 },
    };
    fighter.attack = { kind, elapsed: 0, ...definitions[kind], hasHit: false, queued: null };
    fighter.guarding = false;
    if (kind === 'special') {
      fighter.energy -= 30;
      const forward = new THREE.Vector3(Math.sin(fighter.facing), 0, Math.cos(fighter.facing));
      fighter.velocity.addScaledVector(forward, fighter.type === 'glorious' ? 7 : 2.5);
      this.audio.play('special');
      this.effects.special(fighter.position.clone().add(new THREE.Vector3(0, 1, 0)), fighter.type === 'glorious' ? 0xffa83c : 0x55e6ff);
      this.cameraShake = Math.max(this.cameraShake, 0.12);
    } else {
      const forward = new THREE.Vector3(Math.sin(fighter.facing), 0, Math.cos(fighter.facing));
      fighter.velocity.addScaledVector(forward, kind === 'light' ? 1.8 : 1.1);
    }
  }

  private updateFighter(fighter: Fighter, opponent: Fighter, controls: Controls, delta: number) {
    fighter.attackCooldown = Math.max(0, fighter.attackCooldown - delta);
    fighter.hitStun = Math.max(0, fighter.hitStun - delta);
    fighter.parryTimer = Math.max(0, fighter.parryTimer - delta);
    fighter.dodgeCooldown = Math.max(0, fighter.dodgeCooldown - delta);
    fighter.invulnerable = Math.max(0, fighter.invulnerable - delta);
    fighter.dodgeTimer = Math.max(0, fighter.dodgeTimer - delta);
    fighter.comboTimer = Math.max(0, fighter.comboTimer - delta);
    if (fighter.comboTimer <= 0) fighter.comboCount = 0;

    const dx = opponent.position.x - fighter.position.x;
    const dz = opponent.position.z - fighter.position.z;
    const targetFacing = Math.atan2(dx, dz);
    const facingDelta = Math.atan2(Math.sin(targetFacing - fighter.facing), Math.cos(targetFacing - fighter.facing));
    fighter.facing += facingDelta * Math.min(1, delta * 14);

    if (fighter.attack) {
      const attack = fighter.attack;
      attack.elapsed += delta;
      if (controls.light && attack.kind === 'light' && attack.elapsed > 0.12) attack.queued = 'light';
      if (!attack.hasHit && attack.elapsed >= attack.hitAt) {
        attack.hasHit = true;
        this.tryHit(fighter, opponent, attack);
      }
      if (attack.elapsed >= attack.duration) {
        const queued = attack.queued;
        fighter.attack = null;
        fighter.attackCooldown = 0.12;
        if (queued) this.startAttack(fighter, queued);
      }
    } else if (fighter.hitStun <= 0) {
      fighter.guarding = controls.guard && fighter.grounded && fighter.dodgeTimer <= 0;
      if (controls.guardPressed && fighter.guarding) fighter.parryTimer = 0.18;

      if (controls.dodge && fighter.dodgeCooldown <= 0 && fighter.grounded) {
        const direction = controls.move.lengthSq() > 0.01
          ? controls.move.clone().normalize()
          : new THREE.Vector2(-Math.sin(fighter.facing), -Math.cos(fighter.facing));
        fighter.velocity.set(direction.x * 10, 0, direction.y * 10);
        fighter.dodgeTimer = 0.28;
        fighter.dodgeCooldown = 0.65;
        fighter.invulnerable = 0.32;
        fighter.guarding = false;
        this.effects.dust(fighter.position);
      } else if (controls.jump && fighter.grounded) {
        fighter.verticalVelocity = 5.3;
        fighter.guarding = false;
      } else if (controls.special) {
        this.startAttack(fighter, 'special');
      } else if (controls.heavy) {
        this.startAttack(fighter, 'heavy');
      } else if (controls.light) {
        this.startAttack(fighter, 'light');
      }

      if (!fighter.attack) {
        if (fighter.dodgeTimer > 0) {
          fighter.velocity.multiplyScalar(Math.exp(-delta * 2));
        } else {
          const speed = fighter.guarding ? 1.45 : 3.8;
          const targetX = controls.move.x * speed;
          const targetZ = controls.move.y * speed;
          const acceleration = 1 - Math.exp(-delta * (controls.move.lengthSq() > 0 ? 15 : 10));
          fighter.velocity.x = THREE.MathUtils.lerp(fighter.velocity.x, targetX, acceleration);
          fighter.velocity.z = THREE.MathUtils.lerp(fighter.velocity.z, targetZ, acceleration);
        }
      }
    } else {
      fighter.guarding = false;
      fighter.velocity.multiplyScalar(Math.exp(-delta * 5));
    }

    if (fighter.attack?.kind === 'special' && fighter.attack.elapsed < 0.28 && fighter.type === 'glorious') {
      const forward = new THREE.Vector3(Math.sin(fighter.facing), 0, Math.cos(fighter.facing));
      fighter.velocity.addScaledVector(forward, delta * 8);
    }

    if (!fighter.grounded || fighter.verticalVelocity > 0) {
      fighter.verticalVelocity -= 12.5 * delta;
      fighter.position.y += fighter.verticalVelocity * delta;
      if (fighter.position.y <= GROUND_Y) {
        if (fighter.verticalVelocity < -2) this.effects.dust(fighter.position);
        fighter.position.y = GROUND_Y;
        fighter.verticalVelocity = 0;
      }
    }

    fighter.position.x += fighter.velocity.x * delta;
    fighter.position.z += fighter.velocity.z * delta;
    const radius = Math.hypot(fighter.position.x, fighter.position.z);
    if (radius > ARENA_RADIUS) {
      fighter.position.x *= ARENA_RADIUS / radius;
      fighter.position.z *= ARENA_RADIUS / radius;
      fighter.velocity.multiplyScalar(0.4);
    }
    fighter.velocity.x *= Math.exp(-delta * (fighter.attack ? 4 : 1.5));
    fighter.velocity.z *= Math.exp(-delta * (fighter.attack ? 4 : 1.5));
  }

  private tryHit(attacker: Fighter, defender: Fighter, attack: Attack) {
    if (defender.health <= 0 || defender.invulnerable > 0) return;
    const dx = defender.position.x - attacker.position.x;
    const dz = defender.position.z - attacker.position.z;
    const distance = Math.hypot(dx, dz);
    const forwardX = Math.sin(attacker.facing);
    const forwardZ = Math.cos(attacker.facing);
    const dot = distance > 0.001 ? (dx / distance) * forwardX + (dz / distance) * forwardZ : 1;
    if (distance > attack.range + 0.3 || dot < 0.05 || Math.abs(defender.position.y - attacker.position.y) > 1.5) return;

    const defenderForwardX = Math.sin(defender.facing);
    const defenderForwardZ = Math.cos(defender.facing);
    const defenderDot = distance > 0.001 ? (-dx / distance) * defenderForwardX + (-dz / distance) * defenderForwardZ : 1;
    const isGuarding = defender.guarding && defenderDot > 0.1;
    const hitPosition = new THREE.Vector3(
      (attacker.position.x + defender.position.x) / 2,
      Math.max(1.1, (attacker.position.y + defender.position.y) / 2 + 1.25),
      (attacker.position.z + defender.position.z) / 2,
    );
    const color = attacker.type === 'glorious' ? 0xffa43c : 0x55e6ff;

    if (isGuarding && defender.parryTimer > 0) {
      defender.parryTimer = 0;
      defender.energy = Math.min(100, defender.energy + 20);
      attacker.attack = null;
      attacker.attackCooldown = 0.4;
      attacker.hitStun = 0.75;
      attacker.velocity.set(-forwardX * 3, 0, -forwardZ * 3);
      this.effects.hit(hitPosition, 0xffffff, true);
      this.audio.play('parry');
      this.callbacks.onAnnounce('PERFECT PARRY', true);
      this.callbacks.onImpact(true);
      this.cameraShake = 0.22;
      this.hitstop = 0.1;
      return;
    }

    let damage = attack.damage;
    if (isGuarding) {
      damage *= 0.18;
      defender.energy = Math.min(100, defender.energy + 4);
      defender.velocity.set(dx * 0.35, 0, dz * 0.35);
      this.audio.play('block');
      this.effects.hit(hitPosition, 0x8fdcff, false);
    } else {
      defender.hitStun = attack.hitStun;
      defender.attack = null;
      defender.guarding = false;
      defender.velocity.set((dx / Math.max(distance, 0.1)) * attack.knockback, 0, (dz / Math.max(distance, 0.1)) * attack.knockback);
      if (attack.kind !== 'light') defender.verticalVelocity = Math.max(defender.verticalVelocity, attack.kind === 'heavy' ? 2.2 : 3.1);
      attacker.energy = Math.min(100, attacker.energy + (attack.kind === 'light' ? 8 : attack.kind === 'heavy' ? 12 : 0));
      attacker.comboCount = attacker.comboTimer > 0 ? attacker.comboCount + 1 : 1;
      attacker.comboTimer = 1;
      if (attacker.comboCount >= 2) {
        this.callbacks.onCombo(attacker === this.p1 ? 1 : 2, attacker.comboCount);
      }
      this.audio.play(attack.kind === 'light' ? 'light' : attack.kind === 'heavy' ? 'heavy' : 'special');
      this.effects.hit(hitPosition, color, attack.kind !== 'light');
      this.hitstop = attack.kind === 'light' ? 0.045 : 0.085;
      this.cameraShake = attack.kind === 'light' ? 0.1 : attack.kind === 'heavy' ? 0.22 : 0.3;
    }

    defender.health = Math.max(0, defender.health - damage);
    this.callbacks.onImpact(attack.kind !== 'light');
  }

  private separateFighters() {
    const dx = this.p2.position.x - this.p1.position.x;
    const dz = this.p2.position.z - this.p1.position.z;
    const distance = Math.hypot(dx, dz);
    if (distance < 1.05 && distance > 0.001) {
      const push = (1.05 - distance) / 2;
      this.p1.position.x -= (dx / distance) * push;
      this.p1.position.z -= (dz / distance) * push;
      this.p2.position.x += (dx / distance) * push;
      this.p2.position.z += (dz / distance) * push;
    }
  }

  private endRound(winner: Fighter | null) {
    if (this.phase !== 'playing') return;
    this.roundWinner = winner;
    if (winner) winner.rounds++;
    this.phase = 'roundEnd';
    this.roundEndTimer = 2.6;
    this.p1.attack = null;
    this.p2.attack = null;
    this.p1.guarding = false;
    this.p2.guarding = false;
    const announcement = this.timer <= 0 ? 'TIME UP' : winner ? 'K.O.' : 'DOUBLE K.O.';
    this.callbacks.onAnnounce(announcement, true);
    this.audio.play('ko');
    this.cameraShake = 0.35;
    this.callbacks.onHUD(this.hudState());
  }

  private finishRound() {
    if (!this.roundWinner) {
      this.startRound();
      return;
    }
    if (this.p1.rounds >= 2 || this.p2.rounds >= 2) {
      const playerWon = this.p1.rounds >= 2;
      this.phase = 'matchEnd';
      this.callbacks.onAnnounce(playerWon ? 'VICTORY' : 'DEFEAT', true);
      this.audio.play('victory');
      this.callbacks.onMatchEnd(playerWon, this.p1.rounds, this.p2.rounds);
    } else {
      this.round++;
      this.startRound();
    }
  }

  private updateCamera(delta: number, time: number) {
    if (this.phase === 'menu') {
      this.desiredCamera.set(7.2 + Math.sin(time * 0.18) * 0.5, 3.7, 10.2);
      this.lookTarget.lerp(new THREE.Vector3(1.4, 1.25, 0), 1 - Math.exp(-delta * 3));
    } else {
      const midX = (this.p1.position.x + this.p2.position.x) / 2;
      const midZ = (this.p1.position.z + this.p2.position.z) / 2;
      const distance = this.distance(this.p1, this.p2);
      this.desiredCamera.set(midX * 0.45 + 3.8, 5.1, midZ + 8.7 + distance * 0.18);
      this.lookTarget.lerp(new THREE.Vector3(midX * 0.7, 1.15, midZ - 0.35), 1 - Math.exp(-delta * 5));
    }
    const smoothing = 1 - Math.exp(-delta * 4.5);
    this.camera.position.lerp(this.desiredCamera, smoothing);
    if (this.cameraShake > 0.001) {
      this.camera.position.x += (Math.random() - 0.5) * this.cameraShake;
      this.camera.position.y += (Math.random() - 0.5) * this.cameraShake * 0.6;
      this.cameraShake *= Math.exp(-delta * 12);
    }
    this.camera.lookAt(this.lookTarget);
  }

  update(delta: number, time: number) {
    this.updateCamera(delta, time);

    if (this.phase === 'menu' || this.phase === 'matchEnd' || this.phase === 'paused') {
      this.p1.syncModel(delta, time, emptyControls());
      this.p2.syncModel(delta, time, emptyControls());
      this.pressed.clear();
      return;
    }

    if (this.phase === 'countdown') {
      this.countdown -= delta;
      const step = Math.ceil(this.countdown);
      if (step < this.countdownStep) {
        this.countdownStep = step;
        if (step > 0) {
          this.callbacks.onAnnounce(String(step));
          this.audio.play('round');
        } else {
          this.callbacks.onAnnounce('FIGHT!');
          this.audio.play('round');
          this.phase = 'playing';
        }
      }
      this.p1.syncModel(delta, time, emptyControls());
      this.p2.syncModel(delta, time, emptyControls());
      this.pressed.clear();
      this.callbacks.onHUD(this.hudState());
      return;
    }

    if (this.phase === 'roundEnd') {
      this.roundEndTimer -= delta;
      this.p1.syncModel(delta, time, emptyControls());
      this.p2.syncModel(delta, time, emptyControls());
      if (this.roundEndTimer <= 0) this.finishRound();
      this.pressed.clear();
      return;
    }

    if (this.hitstop > 0) {
      this.hitstop -= delta;
      this.p1.syncModel(delta, time, emptyControls());
      this.p2.syncModel(delta, time, emptyControls());
      return;
    }

    this.timer -= delta;
    const playerControls = this.playerControls();
    const cpuControls = this.aiControls(delta);
    this.updateFighter(this.p1, this.p2, playerControls, delta);
    this.updateFighter(this.p2, this.p1, cpuControls, delta);
    this.separateFighters();
    this.p1.syncModel(delta, time, playerControls);
    this.p2.syncModel(delta, time, cpuControls);
    this.callbacks.onHUD(this.hudState());
    this.pressed.clear();

    if (this.p1.health <= 0 || this.p2.health <= 0) {
      const winner = this.p1.health <= 0 && this.p2.health <= 0 ? null : this.p1.health <= 0 ? this.p2 : this.p1;
      this.endRound(winner);
    } else if (this.timer <= 0) {
      const winner = this.p1.health === this.p2.health ? null : this.p1.health > this.p2.health ? this.p1 : this.p2;
      this.endRound(winner);
    }
  }

  dispose() {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
  }
}
