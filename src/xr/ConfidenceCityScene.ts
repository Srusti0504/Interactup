import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as xb from 'xrblocks';
import { DISTRICTS } from '../data/seed';
import { store } from '../state/store';
import type { DistrictId } from '../types';

interface DistrictNode {
  id: DistrictId;
  group: THREE.Group;
  coreMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
  baseAngle: number;
  orbitRadius: number;
  curve: THREE.CatmullRomCurve3;
  pulseMesh: THREE.Mesh;
  trailMesh: THREE.Mesh;
}

export class ConfidenceCityScene extends xb.Script {
  private cityRoot = new THREE.Group();
  private sparkGroup = new THREE.Group();
  private sparkCore!: THREE.Mesh;
  private sparkHaloA!: THREE.Mesh;
  private sparkHaloB!: THREE.Mesh;
  private districtNodes: DistrictNode[] = [];
  private starMesh!: THREE.InstancedMesh;
  private spatialCard?: xb.UICard;
  private spatialStatus?: xb.UIText;
  private disposables: { dispose: () => void }[] = [];
  private pointerTarget = new THREE.Vector2(0, 0);
  private pointerSmooth = new THREE.Vector2(0, 0);
  private elapsed = 0;
  private focusedDistrict: DistrictId | null = null;
  private sparkLevel = 1;
  private envRenderTarget?: THREE.WebGLRenderTarget;
  private unsubscribe?: () => void;

  private onPointerMove = (e: PointerEvent) => {
    this.pointerTarget.x = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    this.pointerTarget.y = -(e.clientY / Math.max(1, window.innerHeight)) * 2 + 1;
  };

  init() {
    this.setupAtmosphereAndLighting();
    this.cityRoot.position.set(0, 0.25, -3.4);
    this.add(this.cityRoot);

    this.buildGroundConstellation();
    this.buildStarfield();
    this.buildCentralSpark();
    this.buildDistricts();
    this.buildSpatialCard();

    window.addEventListener('pointermove', this.onPointerMove, { passive: true });
    this.unsubscribe = store.subscribe((state) => {
      this.focusedDistrict = state.focusedDistrict;
      this.sparkLevel = state.profile.sparkLevel;
      if (this.spatialStatus) {
        const focusLabel = this.focusedDistrict
          ? DISTRICTS.find((d) => d.id === this.focusedDistrict)?.name ?? 'City Center'
          : 'All 4 Districts Active';
        this.spatialStatus.text = `Spark Lv.${state.profile.sparkLevel} (${state.profile.sparkXp} XP) · ${focusLabel}`;
      }
    });
  }

  private setupAtmosphereAndLighting() {
    const scene = xb.core?.scene;
    const renderer = xb.core?.renderer;

    if (scene) {
      scene.background = new THREE.Color(0x050816);
      scene.fog = new THREE.FogExp2(0x050816, 0.048);
    }

    if (renderer && 'toneMapping' in renderer) {
      try {
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.05;
        const pmrem = new THREE.PMREMGenerator(renderer as THREE.WebGLRenderer);
        const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04);
        this.envRenderTarget = envTex;
        if (scene) scene.environment = envTex.texture;
        pmrem.dispose();
      } catch {
        // Fallback gracefully if renderer backend does not support PMREM
      }
    }

    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x090d24, 1.35);
    const key = new THREE.DirectionalLight(0xfff1dc, 2.2);
    key.position.set(4, 7, 3);
    const rim = new THREE.DirectionalLight(0x6366f1, 1.15);
    rim.position.set(-5, 3, -4);
    const sparkLight = new THREE.PointLight(0xa78bfa, 4.5, 9, 1.8);
    sparkLight.position.set(0, 1.15, -3.4);

    this.add(hemi, key, rim, sparkLight);
  }

  private buildGroundConstellation() {
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      emissive: 0x312e81,
      emissiveIntensity: 0.4,
      roughness: 0.45,
      metalness: 0.7,
    });
    this.disposables.push(ringMat);

    const radii = [0.75, 1.55, 2.35];
    radii.forEach((r, idx) => {
      const geo = new THREE.RingGeometry(r - 0.014, r + 0.014, 64);
      const mesh = new THREE.Mesh(geo, ringMat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = -0.3 + idx * 0.002;
      mesh.xb = { pointerEvents: 'none' };
      this.cityRoot.add(mesh);
      this.disposables.push(geo);
    });

    const floorGeo = new THREE.CircleGeometry(4.2, 64);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x070b1d,
      roughness: 0.72,
      metalness: 0.25,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.32;
    floor.xb = { pointerEvents: 'none' };
    this.cityRoot.add(floor);
    this.disposables.push(floorGeo, floorMat);
  }

  private buildStarfield() {
    const count = 200;
    const starGeo = new THREE.OctahedronGeometry(0.022, 0);
    const starMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
    this.starMesh = new THREE.InstancedMesh(starGeo, starMat, count);
    this.starMesh.xb = { pointerEvents: 'none' };

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const palette = [0x93c5fd, 0xc4b5fd, 0xfde68a, 0xf9a8d4];

    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const dist = 3.5 + Math.random() * 9.5;
      dummy.position.set(
        Math.cos(theta) * dist,
        0.5 + Math.random() * 5.2,
        Math.sin(theta) * dist - 3.0
      );
      dummy.scale.setScalar(0.5 + Math.random() * 1.1);
      dummy.updateMatrix();
      this.starMesh.setMatrixAt(i, dummy.matrix);
      color.setHex(palette[i % palette.length]);
      this.starMesh.setColorAt(i, color);
    }
    this.starMesh.instanceMatrix.needsUpdate = true;
    if (this.starMesh.instanceColor) this.starMesh.instanceColor.needsUpdate = true;
    this.add(this.starMesh);
    this.disposables.push(starGeo, starMat);
  }

  private buildCentralSpark() {
    this.sparkGroup.position.set(0, 0.72, 0);

    // Base plinth
    const baseGeo = new THREE.CylinderGeometry(0.28, 0.36, 0.14, 24);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      metalness: 0.75,
      roughness: 0.3,
    });
    const base = new THREE.Mesh(baseGeo, baseMat);
    base.position.y = -0.92;
    this.sparkGroup.add(base);

    // Translucent light pillar
    const beamGeo = new THREE.CylinderGeometry(0.07, 0.22, 1.5, 24, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x8b5cf6,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.y = -0.15;
    beam.xb = { pointerEvents: 'none' };
    this.sparkGroup.add(beam);

    // Spark Core Crystal
    const coreGeo = new THREE.OctahedronGeometry(0.22, 1);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xfde68a,
      emissive: 0x8b5cf6,
      emissiveIntensity: 1.5,
      roughness: 0.18,
      metalness: 0.4,
    });
    this.sparkCore = new THREE.Mesh(coreGeo, coreMat);
    this.sparkGroup.add(this.sparkCore);

    // Orbiting Rings
    const haloGeo = new THREE.TorusGeometry(0.36, 0.012, 16, 48);
    const haloMatA = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x22d3ee,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    });
    const haloMatB = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.85,
      roughness: 0.2,
    });
    this.sparkHaloA = new THREE.Mesh(haloGeo, haloMatA);
    this.sparkHaloB = new THREE.Mesh(haloGeo, haloMatB);
    this.sparkHaloA.rotation.x = Math.PI / 3;
    this.sparkHaloB.rotation.y = Math.PI / 3;
    this.sparkGroup.add(this.sparkHaloA, this.sparkHaloB);

    this.cityRoot.add(this.sparkGroup);
    this.disposables.push(baseGeo, baseMat, beamGeo, beamMat, coreGeo, coreMat, haloGeo, haloMatA, haloMatB);
  }

  private buildDistricts() {
    const angles = [-Math.PI * 0.78, -Math.PI * 0.28, Math.PI * 0.24, Math.PI * 0.75];
    const orbitRadius = 1.68;

    DISTRICTS.forEach((district, index) => {
      const angle = angles[index];
      const accent = new THREE.Color(district.accentHex);

      const group = new THREE.Group();
      group.name = `District-${district.id}`;
      const px = Math.cos(angle) * orbitRadius;
      const pz = Math.sin(angle) * orbitRadius * 0.75;
      group.position.set(px, 0.3, pz);

      // Architectural Hexagon Plinth
      const plinthGeo = new THREE.CylinderGeometry(0.24, 0.3, 0.14, 6);
      const plinthMat = new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        metalness: 0.65,
        roughness: 0.35,
      });
      const plinth = new THREE.Mesh(plinthGeo, plinthMat);
      plinth.position.y = -0.45;
      group.add(plinth);

      // Unique geometric landmark per district
      let coreGeo: THREE.BufferGeometry;
      if (district.id === 'speak') {
        // Amphitheatre spire
        coreGeo = new THREE.ConeGeometry(0.14, 0.42, 16);
      } else if (district.id === 'connect') {
        // Interlocking community torus knot
        coreGeo = new THREE.TorusKnotGeometry(0.11, 0.032, 64, 12);
      } else if (district.id === 'build') {
        // Structural builder icosahedron monolith
        coreGeo = new THREE.DodecahedronGeometry(0.16, 0);
      } else {
        // Summit beacon diamond
        coreGeo = new THREE.OctahedronGeometry(0.17, 0);
      }

      const coreMat = new THREE.MeshStandardMaterial({
        color: accent,
        emissive: accent,
        emissiveIntensity: 0.95,
        roughness: 0.22,
        metalness: 0.5,
      });
      const coreMesh = new THREE.Mesh(coreGeo, coreMat);
      coreMesh.position.y = 0.08;
      coreMesh.userData.districtId = district.id;
      group.add(coreMesh);

      // Accent floating collar ring
      const ringGeo = new THREE.TorusGeometry(0.23, 0.011, 12, 36);
      const ringMat = new THREE.MeshStandardMaterial({
        color: accent,
        emissive: accent,
        emissiveIntensity: 0.75,
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.rotation.x = Math.PI / 2;
      ringMesh.position.y = -0.18;
      group.add(ringMesh);

      // Light trail curve connecting central Spark to District
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.68, 0),
        new THREE.Vector3(px * 0.5, 0.88, pz * 0.5),
        new THREE.Vector3(px, 0.34, pz),
      ]);
      const trailGeo = new THREE.TubeGeometry(curve, 24, 0.01, 8, false);
      const trailMat = new THREE.MeshBasicMaterial({
        color: accent,
        transparent: true,
        opacity: 0.45,
      });
      const trailMesh = new THREE.Mesh(trailGeo, trailMat);
      trailMesh.xb = { pointerEvents: 'none' };
      this.cityRoot.add(trailMesh);

      // Traveling spark pulse bead along curve
      const pulseGeo = new THREE.SphereGeometry(0.03, 12, 12);
      const pulseMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const pulseMesh = new THREE.Mesh(pulseGeo, pulseMat);
      pulseMesh.xb = { pointerEvents: 'none' };
      this.cityRoot.add(pulseMesh);

      this.cityRoot.add(group);
      this.districtNodes.push({
        id: district.id,
        group,
        coreMesh,
        ringMesh,
        baseAngle: angle,
        orbitRadius,
        curve,
        pulseMesh,
        trailMesh,
      });

      this.disposables.push(
        plinthGeo,
        plinthMat,
        coreGeo,
        coreMat,
        ringGeo,
        ringMat,
        trailGeo,
        trailMat,
        pulseGeo,
        pulseMat
      );
    });
  }

  private buildSpatialCard() {
    this.spatialStatus = new xb.UIText({
      text: 'Spark Lv.1 · All 4 Districts Active',
      style: {
        fontSize: 16,
        color: '#22d3ee',
        textAlign: 'center',
      },
    });

    const card = new xb.UICard({
      size: { width: 0.68, height: 'auto' },
      manipulation: true,
      edge: true,
      style: {
        flexDirection: 'column',
        gap: 10,
        padding: 18,
        backgroundColor: '#0b1229',
        borderRadius: 20,
      },
      children: [
        new xb.UIText({
          text: 'THE CONFIDENCE CITY',
          style: { fontSize: 22, fontWeight: 'bold', textAlign: 'center', color: '#f4f6fb' },
        }),
        this.spatialStatus,
        new xb.UIPanel({
          style: { width: '100%', flexDirection: 'row', gap: 8 },
          children: [
            new xb.UIButton({
              label: '30s Lab',
              icon: 'mic',
              style: { flexGrow: 1 },
              onClick: () => store.setView('lab'),
            }),
            new xb.UIButton({
              label: 'Dashboard',
              icon: 'dashboard',
              style: { flexGrow: 1 },
              onClick: () => store.setView('dashboard'),
            }),
          ],
        }),
      ],
    });
    card.position.set(0, 1.32, -1.65);
    this.spatialCard = card;
    this.add(card);
  }

  onSelectEnd(event: xb.SelectEvent) {
    const target = event.target as THREE.Object3D | undefined;
    if (!target) return;
    let cursor: THREE.Object3D | null = target;
    while (cursor) {
      if (cursor.userData?.districtId) {
        const dId = cursor.userData.districtId as DistrictId;
        store.setFocusedDistrict(dId);
        const info = DISTRICTS.find((d) => d.id === dId);
        if (info) {
          store.pushToast(info.name, info.promise, 'info');
        }
        return;
      }
      cursor = cursor.parent;
    }
  }

  update() {
    const dt = Math.min(xb.getDeltaTime?.() ?? 0.016, 0.05);
    this.elapsed += dt;

    // Gentle parallax drift toward pointer
    this.pointerSmooth.lerp(this.pointerTarget, 0.06);
    this.cityRoot.rotation.y = this.pointerSmooth.x * 0.14 + Math.sin(this.elapsed * 0.18) * 0.04;
    this.cityRoot.rotation.x = this.pointerSmooth.y * 0.04;

    // Central Spark pulse scaled slightly with user's Spark level
    const levelBoost = 1 + Math.min(this.sparkLevel - 1, 8) * 0.04;
    const pulse = 1 + Math.sin(this.elapsed * 2.4) * 0.06;
    if (this.sparkCore) {
      this.sparkCore.rotation.y += dt * 0.85;
      this.sparkCore.scale.setScalar(levelBoost * pulse);
    }
    if (this.sparkHaloA && this.sparkHaloB) {
      this.sparkHaloA.rotation.z += dt * 0.9;
      this.sparkHaloB.rotation.x -= dt * 0.7;
    }

    // District animations & traveling light pulses
    this.districtNodes.forEach((node, idx) => {
      const isFocused = this.focusedDistrict === node.id;
      node.coreMesh.rotation.y += dt * (isFocused ? 1.8 : 0.7);
      node.coreMesh.position.y = 0.08 + Math.sin(this.elapsed * 1.9 + idx * 1.3) * 0.045;
      const targetScale = isFocused ? 1.28 : 1.0;
      node.group.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.1);
      node.ringMesh.rotation.z += dt * (isFocused ? 1.5 : 0.5);

      const t = (this.elapsed * 0.35 + idx * 0.25) % 1;
      node.curve.getPointAt(t, node.pulseMesh.position);
    });
  }

  dispose() {
    window.removeEventListener('pointermove', this.onPointerMove);
    this.unsubscribe?.();
    this.envRenderTarget?.dispose();
    for (const item of this.disposables) {
      item.dispose();
    }
    if (this.spatialCard) {
      this.spatialCard.removeFromParent();
    }
  }
}
