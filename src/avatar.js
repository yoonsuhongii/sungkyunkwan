// 아바타 꾸미기 — 얼굴·머리·도포·소품을 고르고 3D 미리보기로 확인
import * as THREE from 'three';
import { makeCharacter, animateCharacter, ROBES } from './character.js';

export const AVATAR_DEFAULT = {
  skin: '#f2c9a0', eyes: 'dot', brows: 'soft', blush: true,
  hairStyle: 'short', hair: '#2b1d14', accessory: 'yugeon',
  outfit: '#4a6fa5', pattern: 'none', belt: '#c92a2a', item: 'none',
};
const SKINS = ['#fde0c8', '#f2c9a0', '#e0ac7e', '#c68a5e', '#8d5a3b'];
const HAIRS = ['#2b1d14', '#5a3825', '#8a5a3c', '#c9a06a', '#3a3a48'];
const BELTS = ['#c92a2a', '#1c3d6e', '#5c3a8a', '#2b5a3a', '#e8c46a'];
const OUTFITS = [...ROBES, '#7a3b2a', '#b5d99c'];

// 탭 → 항목 → 선택지 (값, 보이는 이름)
const OPTIONS = {
  face: [
    { key: 'skin', label: '피부', swatch: SKINS },
    { key: 'eyes', label: '눈', choices: [['dot', '동글'], ['sparkle', '반짝'], ['line', '웃음'], ['sleepy', '졸린']] },
    { key: 'brows', label: '눈썹', choices: [['none', '없음'], ['soft', '얇게'], ['bold', '진하게']] },
    { key: 'blush', label: '볼터치', choices: [[true, '있음'], [false, '없음']] },
  ],
  hair: [
    { key: 'hairStyle', label: '머리 모양', choices: [['short', '단정'], ['bun', '상투'], ['long', '긴머리'], ['ponytail', '묶음'], ['braid', '댕기'], ['perm', '곱슬']] },
    { key: 'hair', label: '머리색', swatch: HAIRS },
    { key: 'accessory', label: '머리쓰개', choices: [['yugeon', '유건'], ['gat', '갓'], ['bokgeon', '복건'], ['binyeo', '비녀'], ['flower', '꽃'], ['none', '없음']] },
  ],
  robe: [
    { key: 'outfit', label: '도포 색', swatch: OUTFITS },
    { key: 'pattern', label: '무늬', choices: [['none', '민무늬'], ['cloud', '구름'], ['crane', '학'], ['flower', '꽃'], ['stripe', '줄무늬']] },
    { key: 'belt', label: '허리끈', swatch: BELTS },
  ],
  item: [
    { key: 'item', label: '손에 들 것', choices: [['none', '없음'], ['fan', '부채'], ['book', '책'], ['brush', '붓'], ['norigae', '노리개']] },
  ],
};

export function toLook(a) {
  return { ...a, robe: true, accessoryColor: a.accessory === 'flower' ? '#ff8fab' : '#1d1b22' };
}

export function createCustomizer(root, initial, onChange) {
  let look = { ...AVATAR_DEFAULT, ...initial };
  root.innerHTML = `
    <div class="av-preview"><canvas></canvas><button type="button" class="ghost small av-random">🎲 랜덤</button></div>
    <div class="av-opts"><div class="seg av-tabs">
      <button type="button" data-t="face" class="on">얼굴</button><button type="button" data-t="hair">머리</button><button type="button" data-t="robe">옷</button><button type="button" data-t="item">소품</button>
    </div><div class="av-panel"></div></div>`;
  const canvas = root.querySelector('canvas'), panel = root.querySelector('.av-panel');
  let tab = 'face';

  // 3D 미리보기 (작은 렌더러 따로)
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#fff6e6', '#6b5a4a', 1.6));
  const key = new THREE.DirectionalLight('#ffffff', 2.2); key.position.set(2, 4, 3); scene.add(key);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50); cam.position.set(0, 1.05, 4.3); cam.lookAt(0, 0.85, 0);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(0.75, 40), new THREE.MeshStandardMaterial({ color: '#c8b894', roughness: 1 })); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  let ch = null, alive = true, spin = 0.5, drag = null;
  const rebuild = () => { if (ch) scene.remove(ch); ch = makeCharacter(toLook(look)); scene.add(ch); };
  const size = () => { const w = canvas.clientWidth || 260, h = canvas.clientHeight || 300; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  canvas.addEventListener('pointerdown', (e) => { drag = e.clientX; });
  addEventListener('pointerup', () => { drag = null; });
  addEventListener('pointermove', (e) => { if (drag !== null) { spin += (e.clientX - drag) * 0.012; drag = e.clientX; } });
  const tick = () => {
    if (!alive) return; requestAnimationFrame(tick);
    if (!root.offsetParent) return; // 숨겨져 있으면 쉬기
    size(); if (drag === null) spin += 0.006; if (ch) { ch.rotation.y = spin; animateCharacter(ch, { wave: Math.sin(performance.now() / 1800) > 0.85 }, performance.now()); }
    renderer.render(scene, cam);
  };

  function draw() {
    root.querySelectorAll('.av-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.t === tab));
    panel.innerHTML = '';
    OPTIONS[tab].forEach((o) => {
      const row = document.createElement('div'); row.className = 'av-row';
      row.innerHTML = `<div class="av-label">${o.label}</div>`;
      const box = document.createElement('div'); box.className = o.swatch ? 'swatches' : 'seg';
      (o.swatch ? o.swatch.map((c) => [c, '']) : o.choices).forEach(([v, name]) => {
        const b = document.createElement('button'); b.type = 'button';
        if (o.swatch) { b.style.background = v; b.title = v; } else b.textContent = name;
        b.classList.toggle('on', look[o.key] === v);
        b.onclick = () => { look[o.key] = v; rebuild(); draw(); onChange?.(look); };
        box.appendChild(b);
      });
      row.appendChild(box); panel.appendChild(row);
    });
  }
  root.querySelectorAll('.av-tabs button').forEach((b) => b.onclick = () => { tab = b.dataset.t; draw(); });
  root.querySelector('.av-random').onclick = () => {
    const pick = (a) => a[Math.floor(Math.random() * a.length)];
    Object.values(OPTIONS).flat().forEach((o) => { look[o.key] = o.swatch ? pick(o.swatch) : pick(o.choices)[0]; });
    rebuild(); draw(); onChange?.(look);
  };
  rebuild(); draw(); tick();
  return { get look() { return { ...look }; }, set(l) { look = { ...AVATAR_DEFAULT, ...l }; rebuild(); draw(); }, dispose() { alive = false; renderer.dispose(); } };
}
