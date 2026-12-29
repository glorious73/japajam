import * as THREE from 'three';

export type FighterType = 'glorious' | 'dolar';
export type AttackKind = 'light' | 'heavy' | 'special';

export interface AnimationState {
  speed: number;
  guarding: boolean;
  attacking: AttackKind | null;
  attackProgress: number;
  hitStun: boolean;
  jumping: boolean;
  dodging: boolean;
  dodgeProgress: number;
}

interface Rig {
  visual: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftElbow: THREE.Group;
  rightElbow: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftKnee: THREE.Group;
  rightKnee: THREE.Group;
  aura: THREE.Group;
}

function standard(color: number, options: Partial<THREE.MeshStandardMaterialParameters> = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.68, metalness: 0.08, flatShading: true, ...options });
}

function part(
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

function capsule(radius: number, length: number, material: THREE.Material, y: number): THREE.Mesh {
  return part(new THREE.CapsuleGeometry(radius, length, 4, 8), material, [0, y, 0]);
}

function createArm(side: number, skin: THREE.Material, cloth: THREE.Material, accent: THREE.Material): {
  arm: THREE.Group;
  elbow: THREE.Group;
} {
  const arm = new THREE.Group();
  arm.position.set(side * 0.43, 1.88, 0);
  arm.add(capsule(0.105, 0.28, cloth, -0.22));

  const shoulder = part(new THREE.SphereGeometry(0.18, 8, 6), accent, [0, 0.01, 0]);
  shoulder.scale.set(1.15, 0.72, 1);
  arm.add(shoulder);

  const elbow = new THREE.Group();
  elbow.position.y = -0.44;
  elbow.add(capsule(0.09, 0.25, skin, -0.19));
  const bracer = capsule(0.115, 0.16, accent, -0.25);
  elbow.add(bracer);
  const fist = part(new THREE.SphereGeometry(0.12, 8, 6), skin, [0, -0.43, 0.015]);
  fist.scale.set(0.9, 1.05, 1.1);
  elbow.add(fist);
  arm.add(elbow);
  return { arm, elbow };
}

function createLeg(side: number, cloth: THREE.Material, boot: THREE.Material, accent: THREE.Material): {
  leg: THREE.Group;
  knee: THREE.Group;
} {
  const leg = new THREE.Group();
  leg.position.set(side * 0.19, 1.15, 0);
  leg.add(capsule(0.125, 0.3, cloth, -0.26));
  const knee = new THREE.Group();
  knee.position.y = -0.52;
  knee.add(capsule(0.1, 0.3, boot, -0.24));
  const foot = part(new THREE.BoxGeometry(0.22, 0.18, 0.36), boot, [0, -0.5, 0.07]);
  knee.add(foot);
  const bootTrim = part(new THREE.BoxGeometry(0.23, 0.055, 0.37), accent, [0, -0.43, 0.07]);
  knee.add(bootTrim);
  leg.add(knee);
  return { leg, knee };
}

function createHead(type: FighterType, skin: THREE.Material, hair: THREE.Material, accent: THREE.Material): THREE.Group {
  const head = new THREE.Group();
  head.position.y = 2.34;
  const neck = part(new THREE.CylinderGeometry(0.1, 0.12, 0.2, 8), skin, [0, -0.28, 0]);
  head.add(neck);
  const face = part(new THREE.SphereGeometry(0.275, 12, 8), skin, [0, 0, 0]);
  face.scale.set(0.86, 1.08, 0.9);
  head.add(face);

  const eyeWhite = new THREE.MeshBasicMaterial({ color: 0xf4f1e8 });
  const pupil = new THREE.MeshBasicMaterial({ color: type === 'glorious' ? 0x5b2416 : 0x183c55 });
  for (const side of [-1, 1]) {
    const eye = part(new THREE.SphereGeometry(0.035, 6, 4), eyeWhite, [side * 0.085, 0.035, 0.238]);
    eye.scale.set(1.25, 0.55, 0.35);
    eye.castShadow = false;
    head.add(eye);
    const iris = part(new THREE.SphereGeometry(0.016, 6, 4), pupil, [side * 0.085, 0.035, 0.25]);
    iris.castShadow = false;
    head.add(iris);
    const brow = part(new THREE.BoxGeometry(0.105, 0.022, 0.025), hair, [side * 0.085, 0.105, 0.237]);
    brow.rotation.z = side * -0.12;
    head.add(brow);
    const ear = part(new THREE.SphereGeometry(0.055, 6, 4), skin, [side * 0.235, 0, 0]);
    ear.scale.set(0.45, 1, 0.65);
    head.add(ear);
  }
  const nose = part(new THREE.ConeGeometry(0.035, 0.09, 5), skin, [0, -0.025, 0.255]);
  nose.rotation.x = Math.PI / 2;
  head.add(nose);
  const mouth = part(new THREE.BoxGeometry(0.085, 0.012, 0.012), standard(0x743c43), [0, -0.12, 0.235]);
  head.add(mouth);

  if (type === 'glorious') {
    const cap = part(new THREE.SphereGeometry(0.285, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.58), hair, [0, 0.09, -0.015]);
    cap.scale.set(0.92, 1.05, 0.95);
    head.add(cap);
    for (let i = 0; i < 9; i++) {
      const angle = (i / 9) * Math.PI * 2;
      const spike = part(new THREE.ConeGeometry(0.085, 0.38 + (i % 3) * 0.07, 5), i % 3 === 0 ? accent : hair, [
        Math.cos(angle) * 0.17,
        0.27 + (i % 2) * 0.04,
        Math.sin(angle) * 0.14 - 0.03,
      ]);
      spike.rotation.z = Math.cos(angle) * 0.65;
      spike.rotation.x = Math.sin(angle) * 0.65;
      head.add(spike);
    }
  } else {
    const cap = part(new THREE.SphereGeometry(0.29, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.62), hair, [0, 0.09, -0.025]);
    cap.scale.set(0.93, 1.08, 0.96);
    head.add(cap);
    for (let i = 0; i < 6; i++) {
      const strand = part(new THREE.ConeGeometry(0.075, 0.48, 5), hair, [-0.19 + i * 0.075, 0.18, 0.13 - i * 0.018]);
      strand.rotation.z = -0.85 + i * 0.08;
      strand.rotation.x = -0.25;
      head.add(strand);
    }
    const ponytail = part(new THREE.ConeGeometry(0.13, 0.65, 7), hair, [0, 0.02, -0.34]);
    ponytail.rotation.x = -0.55;
    head.add(ponytail);
    const tie = part(new THREE.TorusGeometry(0.105, 0.025, 6, 12), accent, [0, 0.16, -0.25]);
    tie.rotation.x = Math.PI / 2;
    head.add(tie);
  }
  return head;
}

export class FighterModel {
  readonly group = new THREE.Group();
  private readonly rig: Rig;

  constructor(readonly type: FighterType) {
    const skin = standard(type === 'glorious' ? 0xb87555 : 0xd6a078);
    const cloth = standard(type === 'glorious' ? 0x20243a : 0x263c50);
    const darkCloth = standard(type === 'glorious' ? 0x111522 : 0x172635);
    const accent = standard(type === 'glorious' ? 0xf2a83b : 0x4bc6d9, {
      metalness: 0.55,
      roughness: 0.32,
      emissive: type === 'glorious' ? 0x6b2608 : 0x073b48,
      emissiveIntensity: 0.35,
    });
    const hair = standard(type === 'glorious' ? 0x171824 : 0xd8e2e8, { roughness: 0.9 });
    const boot = standard(type === 'glorious' ? 0x171925 : 0x1b2535, { metalness: 0.25 });

    const visual = new THREE.Group();
    this.group.add(visual);

    const torso = new THREE.Group();
    torso.position.y = 0;
    visual.add(torso);
    const chest = capsule(0.32, 0.48, cloth, 1.66);
    chest.scale.set(1.15, 1, 0.68);
    torso.add(chest);
    const abdomen = capsule(0.23, 0.25, darkCloth, 1.25);
    abdomen.scale.set(1.05, 1, 0.72);
    torso.add(abdomen);
    const belt = part(new THREE.CylinderGeometry(0.255, 0.255, 0.12, 10), accent, [0, 1.16, 0]);
    belt.scale.z = 0.75;
    torso.add(belt);
    const beltKnot = part(new THREE.OctahedronGeometry(0.11), accent, [0, 1.15, 0.22]);
    torso.add(beltKnot);

    const chestPlate = part(new THREE.BoxGeometry(0.48, 0.38, 0.08), accent, [0, 1.72, 0.245]);
    chestPlate.rotation.x = -0.08;
    torso.add(chestPlate);
    const chestInset = part(new THREE.BoxGeometry(0.29, 0.22, 0.035), darkCloth, [0, 1.72, 0.295]);
    torso.add(chestInset);
    const emblem = part(new THREE.OctahedronGeometry(type === 'glorious' ? 0.085 : 0.075), accent, [0, 1.73, 0.325]);
    torso.add(emblem);

    if (type === 'dolar') {
      const coatLeft = part(new THREE.BoxGeometry(0.22, 0.75, 0.08), cloth, [-0.22, 1.12, -0.12]);
      coatLeft.rotation.z = -0.12;
      torso.add(coatLeft);
      const coatRight = coatLeft.clone();
      coatRight.position.x = 0.22;
      coatRight.rotation.z = 0.12;
      torso.add(coatRight);
    } else {
      const sash = part(new THREE.BoxGeometry(0.11, 0.8, 0.04), accent, [0.12, 1.48, 0.25]);
      sash.rotation.z = -0.55;
      torso.add(sash);
    }

    const head = createHead(type, skin, hair, accent);
    visual.add(head);

    const left = createArm(-1, skin, cloth, accent);
    const right = createArm(1, skin, cloth, accent);
    visual.add(left.arm, right.arm);
    const leftLeg = createLeg(-1, darkCloth, boot, accent);
    const rightLeg = createLeg(1, darkCloth, boot, accent);
    visual.add(leftLeg.leg, rightLeg.leg);

    const aura = new THREE.Group();
    const auraMaterial = new THREE.MeshBasicMaterial({
      color: type === 'glorious' ? 0xffb43c : 0x55e6ff,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ringA = part(new THREE.TorusGeometry(0.72, 0.025, 6, 48), auraMaterial, [0, 0.12, 0]);
    ringA.rotation.x = Math.PI / 2;
    ringA.castShadow = false;
    const ringB = part(new THREE.TorusGeometry(0.52, 0.018, 6, 40), auraMaterial, [0, 1.25, 0]);
    ringB.rotation.x = Math.PI / 2;
    ringB.castShadow = false;
    aura.add(ringA, ringB);
    const auraLight = new THREE.PointLight(type === 'glorious' ? 0xff8b35 : 0x4bdfff, 18, 4, 2);
    auraLight.position.y = 1.2;
    aura.add(auraLight);
    aura.visible = false;
    visual.add(aura);

    this.rig = {
      visual,
      torso,
      head,
      leftArm: left.arm,
      rightArm: right.arm,
      leftElbow: left.elbow,
      rightElbow: right.elbow,
      leftLeg: leftLeg.leg,
      rightLeg: rightLeg.leg,
      leftKnee: leftLeg.knee,
      rightKnee: rightLeg.knee,
      aura,
    };
  }

  update(delta: number, time: number, state: AnimationState) {
    const rig = this.rig;
    const blend = 1 - Math.exp(-delta * 18);
    const setRotation = (object: THREE.Object3D, x: number, y = 0, z = 0) => {
      object.rotation.x = THREE.MathUtils.lerp(object.rotation.x, x, blend);
      object.rotation.y = THREE.MathUtils.lerp(object.rotation.y, y, blend);
      object.rotation.z = THREE.MathUtils.lerp(object.rotation.z, z, blend);
    };

    const run = Math.min(1, state.speed / 3.5);
    const phase = time * 11;
    let leftArmX = Math.sin(time * 2.2) * 0.035;
    let rightArmX = -leftArmX;
    let leftArmZ = -0.08;
    let rightArmZ = 0.08;
    let leftElbowX = -0.08;
    let rightElbowX = -0.08;
    let leftLegX = Math.sin(phase) * 0.68 * run;
    let rightLegX = -leftLegX;
    let leftKneeX = Math.max(0, -Math.sin(phase)) * 0.65 * run;
    let rightKneeX = Math.max(0, Math.sin(phase)) * 0.65 * run;
    let torsoX = run * 0.08;
    let torsoY = 0;
    let headX = -run * 0.05;
    let visualZ = 0;

    if (run > 0.05) {
      leftArmX = -leftLegX * 0.65;
      rightArmX = -rightLegX * 0.65;
    }
    if (state.guarding) {
      leftArmX = -1.18;
      rightArmX = -1.18;
      leftArmZ = -0.32;
      rightArmZ = 0.32;
      leftElbowX = -1.15;
      rightElbowX = -1.15;
      torsoX = 0.12;
    }
    if (state.jumping) {
      leftLegX = -0.45;
      rightLegX = 0.35;
      leftKneeX = 0.85;
      rightKneeX = 0.55;
      leftArmZ = -0.45;
      rightArmZ = 0.45;
    }
    if (state.hitStun) {
      torsoX = -0.3;
      headX = -0.25;
      leftArmZ = -0.65;
      rightArmZ = 0.65;
    }
    if (state.dodging) {
      visualZ = Math.sin(state.dodgeProgress * Math.PI) * 0.45;
      torsoX = 0.35;
    }

    rig.aura.visible = state.attacking === 'special';
    if (state.attacking) {
      const p = THREE.MathUtils.clamp(state.attackProgress, 0, 1);
      const swing = Math.sin(p * Math.PI);
      if (state.attacking === 'light') {
        rightArmX = -1.75 * swing;
        rightArmZ = 0.12;
        rightElbowX = -0.12 * (1 - swing);
        leftArmX = -0.45 * swing;
        torsoY = -0.38 * swing;
        torsoX = 0.12 * swing;
      } else if (state.attacking === 'heavy') {
        rightLegX = -1.65 * swing;
        rightKneeX = 0.1;
        leftLegX = 0.15 * swing;
        leftArmZ = -0.85 * swing;
        rightArmZ = 0.85 * swing;
        torsoX = 0.18 * swing;
        torsoY = 0.32 * swing;
      } else {
        leftArmZ = -1.25 * swing;
        rightArmZ = 1.25 * swing;
        leftArmX = -0.35 * swing;
        rightArmX = -0.35 * swing;
        torsoX = -0.12 * swing;
        rig.visual.rotation.y = p * Math.PI * 2;
        rig.aura.rotation.y = -p * Math.PI * 4;
        const auraScale = 1 + Math.sin(p * Math.PI * 6) * 0.15;
        rig.aura.scale.setScalar(auraScale);
      }
    } else {
      rig.visual.rotation.y = THREE.MathUtils.lerp(rig.visual.rotation.y % (Math.PI * 2), 0, blend);
      rig.aura.scale.setScalar(1);
    }

    setRotation(rig.leftArm, leftArmX, 0, leftArmZ);
    setRotation(rig.rightArm, rightArmX, 0, rightArmZ);
    setRotation(rig.leftElbow, leftElbowX);
    setRotation(rig.rightElbow, rightElbowX);
    setRotation(rig.leftLeg, leftLegX);
    setRotation(rig.rightLeg, rightLegX);
    setRotation(rig.leftKnee, leftKneeX);
    setRotation(rig.rightKnee, rightKneeX);
    setRotation(rig.torso, torsoX, torsoY);
    setRotation(rig.head, headX, -torsoY * 0.35);
    rig.visual.rotation.z = THREE.MathUtils.lerp(rig.visual.rotation.z, visualZ, blend);
    rig.visual.position.y = Math.sin(time * 2.4) * 0.012 * (1 - run);
  }
}
