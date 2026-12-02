// 후원(後苑) — 텐센트 훈위안 3D 세계모델(HY-World)이 문장 하나로 생성한 3D 가우시안 스플랫 공간
// 명륜당 뒤 협문으로 들어가면 멀리 떨어진 좌표(HUWON)로 순간이동해 이 공간을 걷는다.
import * as THREE from 'three';
import { MASK } from './huwon-mask.js';

// 후원(AI 월드모델 정원) 사용 여부 — 제출본에서는 끔 (true로 바꾸고 public/huwon.spz 를 넣으면 다시 켜짐)
export const HUWON_ON = false;
export const HUWON = { x: 0, z: -400, s: 2.2 }; // 놓을 위치 · 크기 배율
export const HUWON_GATE = { x: -15, z: -19.1 }; // 성균관 쪽 협문 앞
// 스플랫 원래 좌표 → 바닥이 수평이 되게 돌리는 행렬 (바닥 점들로 평면을 맞춰 구함)
const R = [[0.9998853664729637, 0.0143312, 0.004885757359573232], [-0.0143312, 0.79165113, 0.6108053], [0.004885757359573232, -0.6108053, 0.7917657635270364]];
const FLOOR_OFF = 0.70697;
const SPAWN_L = { x: 0, z: 0.6 }; // 후원 안 시작점(스플랫 단위)

export const inHuwonArea = (z) => z < HUWON.z + 120;
export function huwonWalkable(x, z) {
  const lx = (x - HUWON.x) / HUWON.s, lz = (z - HUWON.z) / HUWON.s;
  const i = Math.floor((lz - MASK.z0) / MASK.cell), j = Math.floor((lx - MASK.x0) / MASK.cell);
  if (Math.hypot(lx, lz) > 6.5) return false; // AI가 만든 공간은 생성 지점에서 멀어질수록 흐려짐 → 가운데만 걷기
  return MASK.rows[i]?.[j] === '#';
}
export const HUWON_SPAWN = { x: HUWON.x + SPAWN_L.x * HUWON.s, z: HUWON.z + SPAWN_L.z * HUWON.s };

let group = null, loading = null;
/** 처음 들어갈 때만 스플랫(약 15MB)을 불러옴 */
export function loadHuwon(scene, renderer) {
  if (loading) return loading;
  loading = (async () => {
    const { SparkRenderer, SplatMesh } = await import('@sparkjsdev/spark');
    scene.add(new SparkRenderer({ renderer }));
    group = new THREE.Group(); group.position.set(HUWON.x, 0, HUWON.z); group.scale.setScalar(HUWON.s);
    const splat = new SplatMesh({ url: './huwon.spz' });
    const m = new THREE.Matrix4().set(R[0][0], R[0][1], R[0][2], 0, R[1][0], R[1][1], R[1][2], 0, R[2][0], R[2][1], R[2][2], 0, 0, 0, 0, 1);
    splat.quaternion.setFromRotationMatrix(m); splat.position.y = FLOOR_OFF;
    group.add(splat);
    // 시작점 안내 팻말
    group.add(signPost());
    scene.add(group);
    await splat.initialized;
    return group;
  })();
  return loading;
}

function signPost() {
  const g = new THREE.Group(); g.position.set(SPAWN_L.x + 0.75, 0, SPAWN_L.z - 1.1); g.scale.setScalar(1 / HUWON.s);
  const wood = new THREE.MeshStandardMaterial({ color: '#6b4a2e', roughness: 0.8 });
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.5, 0.1), wood); post.position.y = 0.75; g.add(post);
  const c = document.createElement('canvas'); c.width = 640; c.height = 300;
  const x = c.getContext('2d');
  x.fillStyle = '#f3ead6'; x.fillRect(0, 0, 640, 300); x.strokeStyle = '#6b4a2e'; x.lineWidth = 14; x.strokeRect(7, 7, 626, 286);
  x.fillStyle = '#2a201a'; x.textAlign = 'center';
  x.font = '700 76px "Noto Serif KR",serif'; x.fillText('後 苑 · 후원', 320, 100);
  x.font = '600 34px "Apple SD Gothic Neo","Noto Sans KR",sans-serif';
  x.fillText('이 정원은 AI 월드모델이', 320, 170); x.fillText('문장 하나로 만든 공간이에요', 320, 214);
  x.font = '500 26px "Apple SD Gothic Neo","Noto Sans KR",sans-serif'; x.fillStyle = '#7a6448'; x.fillText('텐센트 훈위안 3D 세계모델 (HY-World)', 320, 266);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.61, 0.05), [wood, wood, wood, wood, new THREE.MeshBasicMaterial({ map: tex }), wood]);
  board.position.y = 1.35; g.add(board);
  g.rotation.y = -0.35;
  return g;
}
