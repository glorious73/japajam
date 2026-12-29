import './style.css';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Arena } from './arena';
import { AudioEngine } from './audio';
import { Effects } from './effects';
import { Difficulty, Game, HudState } from './game';
import { FighterType } from './character';

const $ = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector(selector) as T;
const canvas = $<HTMLCanvasElement>('#game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 120);
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.42, 0.48, 0.88);
composer.addPass(bloom);
composer.addPass(new OutputPass());

const arena = new Arena(scene);
const effects = new Effects(scene);
const audio = new AudioEngine();

const menu = $('#menu');
const hud = $('#hud');
const pauseScreen = $('#pause-screen');
const resultScreen = $('#result-screen');
const announcer = $('#announcer');
const timerElement = $('#timer');
const hitFlash = $('#hit-flash');
let announcerTimeout = 0;
let resultTimeout = 0;
let matchEnding = false;
const comboTimeouts: Record<1 | 2, number> = { 1: 0, 2: 0 };

const game = new Game(scene, camera, audio, effects, {
  onHUD: updateHUD,
  onAnnounce: showAnnouncer,
  onCombo: showCombo,
  onImpact: (heavy) => {
    hitFlash.classList.remove('flash');
    void hitFlash.offsetWidth;
    hitFlash.classList.add('flash');
    if (heavy) camera.fov = 47.5;
    window.setTimeout(() => { camera.fov = 48; camera.updateProjectionMatrix(); }, 90);
  },
  onMatchEnd: (playerWon, p1Rounds, p2Rounds) => {
    matchEnding = true;
    $('#result-title').textContent = playerWon ? 'VICTORY' : 'DEFEAT';
    $('#result-title').style.color = playerWon ? 'var(--gold)' : '#ff7185';
    $('#result-kicker').textContent = playerWon ? 'ARENA CHAMPION' : 'MATCH COMPLETE';
    const winnerName = playerWon ? ($('#p1-name').textContent ?? 'Glorious') : ($('#p2-name').textContent ?? 'Dolar');
    $('#result-subtitle').textContent = `${winnerName} wins the arena.`;
    $('#result-score').textContent = `${p1Rounds} — ${p2Rounds}`;
    resultTimeout = window.setTimeout(() => {
      resultScreen.classList.remove('hidden');
      hud.classList.add('hidden');
    }, 850);
  },
  onPause: () => {
    if (game.inMenu || matchEnding) return;
    togglePause();
  },
});

function updateHUD(state: HudState) {
  ($('#p1-health') as HTMLElement).style.transform = `scaleX(${state.p1Health / 100})`;
  ($('#p1-health-lag') as HTMLElement).style.transform = `scaleX(${state.p1Health / 100})`;
  ($('#p2-health') as HTMLElement).style.transform = `scaleX(${state.p2Health / 100})`;
  ($('#p2-health-lag') as HTMLElement).style.transform = `scaleX(${state.p2Health / 100})`;
  ($('#p1-energy') as HTMLElement).style.transform = `scaleX(${state.p1Energy / 100})`;
  ($('#p2-energy') as HTMLElement).style.transform = `scaleX(${state.p2Energy / 100})`;
  $('#p1-rounds').textContent = `${state.p1Rounds > 0 ? '●' : '○'} ${state.p1Rounds > 1 ? '●' : '○'}`;
  $('#p2-rounds').textContent = `${state.p2Rounds > 0 ? '●' : '○'} ${state.p2Rounds > 1 ? '●' : '○'}`;
  timerElement.textContent = String(state.timer).padStart(2, '0');
  timerElement.classList.toggle('low', state.timer <= 10);
  $('#round-label').textContent = `ROUND ${state.round}`;
  $('#p1-name').textContent = gameTypeName(true);
  $('#p2-name').textContent = gameTypeName(false);
}

function gameTypeName(player: boolean): string {
  const selected = document.querySelector('.character-card.selected')?.getAttribute('data-character');
  const type: FighterType = player
    ? selected === 'dolar' ? 'dolar' : 'glorious'
    : selected === 'dolar' ? 'glorious' : 'dolar';
  return type.toUpperCase();
}

function showAnnouncer(text: string, small = false) {
  window.clearTimeout(announcerTimeout);
  announcer.textContent = text;
  announcer.classList.toggle('small', small);
  announcer.classList.remove('hidden');
  announcer.style.animation = 'none';
  void announcer.offsetWidth;
  announcer.style.animation = '';
  announcerTimeout = window.setTimeout(() => announcer.classList.add('hidden'), small ? 850 : 1050);
}

function showCombo(side: 1 | 2, count: number) {
  const element = $(side === 1 ? '#p1-combo' : '#p2-combo');
  element.innerHTML = `<strong>${count}</strong><span>HIT COMBO</span>`;
  element.classList.add('show');
  window.clearTimeout(comboTimeouts[side]);
  comboTimeouts[side] = window.setTimeout(() => element.classList.remove('show'), 900);
}

function startMatch() {
  window.clearTimeout(resultTimeout);
  matchEnding = false;
  audio.unlock();
  audio.play('ui');
  document.body.classList.add('fighting');
  menu.classList.add('hidden');
  pauseScreen.classList.add('hidden');
  resultScreen.classList.add('hidden');
  hud.classList.remove('hidden');
  announcer.classList.add('hidden');
  game.startMatch();
}

function togglePause() {
  game.togglePause();
  pauseScreen.classList.toggle('hidden', !game.isPaused);
  if (!game.isPaused) audio.play('ui');
}

function returnToMenu() {
  window.clearTimeout(resultTimeout);
  matchEnding = false;
  document.body.classList.remove('fighting');
  game.returnToMenu();
  pauseScreen.classList.add('hidden');
  resultScreen.classList.add('hidden');
  hud.classList.add('hidden');
  announcer.classList.add('hidden');
  menu.classList.remove('hidden');
}

document.querySelectorAll<HTMLButtonElement>('.character-card').forEach((card) => {
  card.addEventListener('click', () => {
    document.querySelectorAll('.character-card').forEach((item) => {
      item.classList.remove('selected');
      item.setAttribute('aria-pressed', 'false');
    });
    card.classList.add('selected');
    card.setAttribute('aria-pressed', 'true');
    const type = card.dataset.character as FighterType;
    game.setPlayerType(type);
    audio.unlock();
    audio.play('ui');
  });
});

document.querySelectorAll<HTMLButtonElement>('[data-difficulty]').forEach((button) => {
  button.addEventListener('click', () => {
    document.querySelectorAll('[data-difficulty]').forEach((item) => item.classList.remove('active'));
    button.classList.add('active');
    game.setDifficulty(button.dataset.difficulty as Difficulty);
    audio.unlock();
    audio.play('ui');
  });
});

$('#start-button').addEventListener('click', startMatch);
$('#resume-button').addEventListener('click', togglePause);
$('#restart-button').addEventListener('click', startMatch);
$('#quit-button').addEventListener('click', returnToMenu);
$('#rematch-button').addEventListener('click', startMatch);
$('#result-menu-button').addEventListener('click', returnToMenu);

$('#mute-button').addEventListener('click', () => {
  audio.unlock();
  audio.setMuted(!audio.muted);
  $('#mute-button').classList.toggle('muted', audio.muted);
  $('#mute-icon').textContent = audio.muted ? '×' : '♪';
  $('#mute-button').setAttribute('aria-label', audio.muted ? 'Unmute audio' : 'Mute audio');
});

window.addEventListener('keydown', (event) => {
  if (event.code === 'Enter' && !menu.classList.contains('hidden')) startMatch();
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && !game.inMenu && !game.isPaused && !matchEnding) togglePause();
});

window.addEventListener('resize', () => {
  const width = window.innerWidth;
  const height = window.innerHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
  composer.setSize(width, height);
});

const clock = new THREE.Clock();
let firstFrame = true;
function animate() {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), 0.05);
  const time = clock.elapsedTime;
  arena.update(delta, time);
  game.update(delta, time);
  effects.update(delta);
  composer.render();
  if (firstFrame) {
    firstFrame = false;
    window.setTimeout(() => {
      $('#loading').classList.add('done');
      window.setTimeout(() => $('#loading').classList.add('hidden'), 650);
    }, 350);
  }
}
animate();
