// Theme-aware three.js track. Track geometry and coordinates are frozen by
// the mechanics contract (spawn z -25, hit z 4.1, lane x positions, camera
// base); materials, lights, props, notes, bursts, and camera character are
// rebuilt per theme from the THEMES scene config.

import * as THREE from 'three';
import type { Note } from './chart';
import { BEAT_MS, HIT_Z, LANE_X, SPAWN_Z, TRACK_DISTANCE } from './config';
import type { Theme } from './themes';

export type TrackStatus = 'menu' | 'countdown' | 'playing' | 'paused' | 'gameOver';

export interface FrameInput {
  now: number;
  visualElapsed: number;
  inRound: boolean;
  travelMs: number;
  hitWindowMs: number;
  pressedLanes: readonly boolean[];
  laneFlashUntil: readonly number[];
  laneMissFlash: readonly boolean[];
  reducedMotion: boolean;
  sectionIndex: 0 | 1 | 2;
  resultsVisible: boolean;
}

interface Burst {
  startedAt: number;
  duration: number;
  update: (progress: number) => void;
  dispose: () => void;
}

const CAMERA_BASE = new THREE.Vector3(0.25, 5.65, 10.5);
const CAMERA_FOV = 49;
const IDLE_CYCLE_MS = 3600;
const IDLE_TRAVEL_MS = 2350;

function disposeObject(object: THREE.Object3D): void {
  object.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(material)) material.forEach((entry) => entry.dispose());
    else if (material) material.dispose();
  });
}

export class Track3D {
  ready = false;

  private readonly mount: HTMLElement;
  private readonly onError: () => void;
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private trackGroup = new THREE.Group();
  private noteGroup = new THREE.Group();
  private theme: Theme | null = null;

  private noteMaterials: THREE.MeshStandardMaterial[] = [];
  private idleNoteMeshes: THREE.Mesh[] = [];
  private noteMeshes = new Map<string, THREE.Mesh>();
  private hitPads: THREE.Mesh[] = [];
  private padMissFlash = [false, false, false, false];
  private gridBars: THREE.Mesh[] = [];
  private bursts: Burst[] = [];

  // Props state
  private dustPoints: THREE.Points | null = null;
  private staticPoints: THREE.Points | null = null;
  private staticBase: Float32Array | null = null;
  private mastBulbs: THREE.Mesh[] = [];
  private bulbColumns: THREE.Mesh[][] = [];
  private confettiPoints: THREE.Points | null = null;
  private bulbsDimUntil = 0;

  // Camera motion state
  private shakeUntil = 0;
  private dipUntil = 0;
  private fovPulseStart = -1;

  private lastFrameAt = 0;
  private resizeObserver: ResizeObserver | null = null;

  constructor(mount: HTMLElement, onError: () => void) {
    this.mount = mount;
    this.onError = onError;
  }

  init(theme: Theme): void {
    try {
      const renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.2;
      renderer.shadowMap.enabled = false;
      renderer.domElement.setAttribute('aria-hidden', 'true');
      this.mount.appendChild(renderer.domElement);
      this.renderer = renderer;

      const camera = new THREE.PerspectiveCamera(CAMERA_FOV, 1, 0.1, 80);
      camera.position.copy(CAMERA_BASE);
      camera.lookAt(0.25, -0.05, -8.7);
      this.camera = camera;

      this.buildScene(theme);

      const resize = (): void => {
        const rect = this.mount.getBoundingClientRect();
        if (rect.width < 2 || rect.height < 2 || !this.renderer || !this.camera) return;
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
        this.renderer.setSize(rect.width, rect.height, false);
        this.camera.aspect = rect.width / rect.height;
        this.camera.updateProjectionMatrix();
      };
      this.resizeObserver = new ResizeObserver(resize);
      this.resizeObserver.observe(this.mount);
      window.addEventListener('resize', resize);
      resize();

      this.ready = true;
    } catch (error) {
      console.error('SplitBeat could not initialize WebGL.', error);
      this.onError();
    }
  }

  /** Swap the whole scene dressing for a new theme (cheap; scene is small). */
  rebuild(theme: Theme): void {
    if (!this.renderer || !this.camera) return;
    if (this.scene) {
      disposeObject(this.scene);
      this.scene = null;
    }
    this.noteMeshes.clear();
    this.bursts = [];
    this.buildScene(theme);
  }

  private buildScene(theme: Theme): void {
    const spec = theme.scene;
    this.theme = theme;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(spec.background);
    scene.fog = new THREE.Fog(spec.fog.color, spec.fog.near, spec.fog.far);
    this.scene = scene;

    this.trackGroup = new THREE.Group();
    this.noteGroup = new THREE.Group();
    scene.add(this.trackGroup, this.noteGroup);
    this.hitPads = [];
    this.gridBars = [];
    this.idleNoteMeshes = [];
    this.mastBulbs = [];
    this.bulbColumns = [];
    this.dustPoints = null;
    this.staticPoints = null;
    this.staticBase = null;
    this.confettiPoints = null;
    this.padMissFlash = [false, false, false, false];

    // Lights
    for (const light of spec.lights) {
      if (light.type === 'ambient') {
        scene.add(new THREE.AmbientLight(light.color, light.intensity));
      } else if (light.type === 'directional') {
        const directional = new THREE.DirectionalLight(light.color, light.intensity);
        if (light.position) directional.position.set(...light.position);
        scene.add(directional);
      } else {
        const point = new THREE.PointLight(light.color, light.intensity, light.distance ?? 0, 2);
        if (light.position) point.position.set(...light.position);
        scene.add(point);
      }
    }

    // Road
    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(8, 34),
      new THREE.MeshStandardMaterial({
        color: spec.road.color,
        roughness: spec.road.roughness,
        metalness: spec.road.metalness,
      }),
    );
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, -0.045, -10.25);
    this.trackGroup.add(road);

    if (spec.radarWireframe) {
      const wire = new THREE.Mesh(
        new THREE.PlaneGeometry(8, 34),
        new THREE.MeshBasicMaterial({
          color: spec.radarWireframe.color,
          wireframe: true,
          transparent: true,
          opacity: spec.radarWireframe.opacity,
        }),
      );
      wire.rotation.x = -Math.PI / 2;
      wire.position.set(0, -0.044, -10.25);
      this.trackGroup.add(wire);
    }

    // Lane tint stripes
    spec.laneColors.forEach((color, index) => {
      const glow = new THREE.Mesh(
        new THREE.PlaneGeometry(1.82, 33.3),
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: spec.laneGlowOpacity,
          depthWrite: false,
        }),
      );
      glow.rotation.x = -Math.PI / 2;
      glow.position.set(LANE_X[index], 0.002, -10.25);
      this.trackGroup.add(glow);
    });

    // Rails
    const railGeometry = new THREE.BoxGeometry(0.04, 0.04, 33.4);
    const matteRails = theme.key === 'hot-press';
    [-3.8, -1.9, 0, 1.9, 3.8].forEach((x, index) => {
      const edge = index === 0 || index === 4;
      const rail = edge ? spec.railEdge : spec.railInner;
      const mesh = new THREE.Mesh(
        railGeometry,
        new THREE.MeshStandardMaterial({
          color: rail.color,
          emissive: rail.emissive,
          emissiveIntensity: rail.emissiveIntensity,
          roughness: matteRails ? 0.9 : 0.4,
          metalness: matteRails ? 0.05 : 0.65,
        }),
      );
      mesh.position.set(x, 0.035, -10.25);
      this.trackGroup.add(mesh);
    });

    // Scrolling beat grid bars
    const barGeometry = new THREE.BoxGeometry(7.58, 0.018, 0.05);
    for (let index = 0; index < 12; index += 1) {
      const bar = new THREE.Mesh(
        barGeometry,
        new THREE.MeshBasicMaterial({
          color: spec.gridMinor.color,
          transparent: true,
          opacity: spec.gridMinor.opacity,
        }),
      );
      bar.position.y = 0.02;
      this.trackGroup.add(bar);
      this.gridBars.push(bar);
    }

    // Strike line
    const strike = new THREE.Mesh(
      new THREE.BoxGeometry(...spec.strike.size),
      new THREE.MeshStandardMaterial({
        color: spec.strike.color,
        emissive: spec.strike.emissive,
        emissiveIntensity: spec.strike.emissiveIntensity,
        roughness: spec.strike.roughness,
        metalness: spec.strike.metalness,
      }),
    );
    strike.position.set(0, 0.105, HIT_Z + 0.02);
    this.trackGroup.add(strike);

    // Lane pads
    const padGeometry = new THREE.BoxGeometry(1.54, spec.pad.height, 0.72);
    spec.laneColors.forEach((color, index) => {
      const pad = new THREE.Mesh(
        padGeometry,
        new THREE.MeshStandardMaterial({
          color: spec.pad.color,
          emissive: color,
          emissiveIntensity: spec.pad.baseIntensity,
          roughness: 0.35,
          metalness: 0.72,
        }),
      );
      pad.position.set(LANE_X[index], 0.14, HIT_Z);
      this.trackGroup.add(pad);
      this.hitPads.push(pad);
    });

    // Note materials (per lane) and idle attract meshes
    this.noteMaterials = spec.laneColors.map((color) => {
      const note = spec.note;
      return new THREE.MeshStandardMaterial({
        color,
        emissive: note.emissiveIntensity > 0 ? color : 0x000000,
        emissiveIntensity: note.emissiveIntensity,
        roughness: note.roughness,
        metalness: note.kind === 'blip' ? 0.2 : note.kind === 'slug' ? note.metalness : note.metalness,
      });
    });

    const idleMaterials = spec.laneColors.map((color) => {
      const idleColor = spec.idleNote.gold ?? color;
      return new THREE.MeshStandardMaterial({
        color: idleColor,
        emissive: spec.idleNote.emissiveIntensity > 0 ? idleColor : 0x000000,
        emissiveIntensity: spec.idleNote.emissiveIntensity,
        roughness: spec.note.roughness,
        transparent: spec.idleNote.opacity < 1,
        opacity: spec.idleNote.opacity,
      });
    });
    for (let index = 0; index < 14; index += 1) {
      const mesh = this.createNoteMesh(idleMaterials[index % 4]);
      mesh.visible = false;
      this.noteGroup.add(mesh);
      this.idleNoteMeshes.push(mesh);
    }

    this.buildProps(theme);
  }

  private createNoteGeometry(): THREE.BufferGeometry {
    const note = this.theme!.scene.note;
    switch (note.kind) {
      case 'slug':
        return new THREE.BoxGeometry(...note.size);
      case 'blip':
        return new THREE.OctahedronGeometry(note.radius);
      case 'coin':
        return new THREE.CylinderGeometry(note.radius, note.radius, note.height, 28);
    }
  }

  private createNoteMesh(material: THREE.MeshStandardMaterial): THREE.Mesh {
    const note = this.theme!.scene.note;
    const mesh = new THREE.Mesh(this.createNoteGeometry(), material);
    if (note.kind === 'blip') mesh.scale.set(...note.scale);
    if (note.kind === 'coin') mesh.rotation.x = Math.PI / 2;
    return mesh;
  }

  private buildProps(theme: Theme): void {
    const props = theme.scene.props;
    if (props.kind === 'press-room') {
      // Drying prints hung along both sides
      const sheetGeometry = new THREE.PlaneGeometry(1.6, 2.2);
      const sheetMaterial = new THREE.MeshStandardMaterial({
        color: props.sheetColor,
        side: THREE.DoubleSide,
        roughness: 0.9,
      });
      let seed = 4271;
      const random = (): number => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      for (let index = 0; index < 10; index += 1) {
        const sheet = new THREE.Mesh(sheetGeometry, sheetMaterial);
        const side = index % 2 === 0 ? -1 : 1;
        sheet.position.set(side * 5.2, 1.6, 2 - Math.floor(index / 2) * 4.5 - (index % 2) * 2.25);
        sheet.rotation.y = (random() - 0.5) * 0.5;
        this.trackGroup.add(sheet);
      }

      // Press rollers on the horizon
      const rollerGeometry = new THREE.CylinderGeometry(1.2, 1.2, 7, 20);
      const rollerMaterial = new THREE.MeshStandardMaterial({
        color: props.rollerColor,
        metalness: 0.6,
        roughness: 0.45,
      });
      [-1, 1].forEach((side) => {
        const roller = new THREE.Mesh(rollerGeometry, rollerMaterial);
        roller.rotation.z = Math.PI / 2;
        roller.position.set(side * 2.4, 1.2, -24);
        this.trackGroup.add(roller);
      });

      // Dust motes drifting upward
      const positions = new Float32Array(props.dust.count * 3);
      for (let index = 0; index < props.dust.count; index += 1) {
        positions[index * 3] = (random() - 0.5) * 22;
        positions[index * 3 + 1] = random() * 12;
        positions[index * 3 + 2] = 8 - random() * 42;
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      this.dustPoints = new THREE.Points(
        geometry,
        new THREE.PointsMaterial({
          color: props.dust.color,
          size: props.dust.size,
          transparent: true,
          opacity: 0.7,
          depthWrite: false,
        }),
      );
      this.scene!.add(this.dustPoints);
    } else if (props.kind === 'listening-post') {
      // Antenna masts topped with sequenced bulbs
      const mastGeometry = new THREE.BoxGeometry(0.07, 3.2, 0.07);
      const mastMaterial = new THREE.MeshBasicMaterial({
        color: props.mastColor,
        transparent: true,
        opacity: props.mastOpacity,
      });
      const bulbGeometry = new THREE.SphereGeometry(0.09, 10, 8);
      for (let side = -1; side <= 1; side += 2) {
        for (let index = 0; index < 8; index += 1) {
          const mast = new THREE.Mesh(mastGeometry, mastMaterial);
          mast.position.set(side * 4.8, 1.6, 4 - index * 4.2);
          this.trackGroup.add(mast);
          const bulb = new THREE.Mesh(
            bulbGeometry,
            new THREE.MeshStandardMaterial({
              color: props.bulbColor,
              emissive: props.bulbColor,
              emissiveIntensity: 0.2,
            }),
          );
          bulb.position.set(side * 4.8, 3.3, 4 - index * 4.2);
          bulb.userData.sequenceIndex = index;
          this.trackGroup.add(bulb);
          this.mastBulbs.push(bulb);
        }
      }

      // Static field
      const count = props.staticField.count;
      const positions = new Float32Array(count * 3);
      let seed = 92821;
      const random = (): number => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      for (let index = 0; index < count; index += 1) {
        positions[index * 3] = (random() - 0.5) * 26;
        positions[index * 3 + 1] = 0.5 + random() * 10;
        positions[index * 3 + 2] = 8 - random() * 44;
      }
      this.staticBase = positions.slice();
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      this.staticPoints = new THREE.Points(
        geometry,
        new THREE.PointsMaterial({
          color: props.staticField.color,
          size: props.staticField.size,
          transparent: true,
          opacity: 0.75,
          depthWrite: false,
        }),
      );
      this.scene!.add(this.staticPoints);
    } else {
      // Marquee bulb columns: 8 per side, 5 stacked bulbs each
      const bulbGeometry = new THREE.SphereGeometry(0.09, 10, 8);
      for (let side = -1; side <= 1; side += 2) {
        for (let column = 0; column < 8; column += 1) {
          const bulbs: THREE.Mesh[] = [];
          for (let level = 0; level < 5; level += 1) {
            const bulb = new THREE.Mesh(
              bulbGeometry,
              new THREE.MeshBasicMaterial({
                color: props.bulbColor,
                transparent: true,
                opacity: props.bulbBaseOpacity,
              }),
            );
            bulb.position.set(side * 4.9, 0.4 + level * 0.55, 4 - column * 4.2);
            this.trackGroup.add(bulb);
            bulbs.push(bulb);
          }
          if (side < 0) this.bulbColumns.push(bulbs);
          else this.bulbColumns[column] = this.bulbColumns[column].concat(bulbs);
        }
      }

      // Confetti (section 3 and results only)
      const count = props.confetti.count;
      const positions = new Float32Array(count * 3);
      const colors = new Float32Array(count * 3);
      const laneColors = this.theme!.scene.laneColors.map((hex) => new THREE.Color(hex));
      let seed = 51423;
      const random = (): number => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      for (let index = 0; index < count; index += 1) {
        positions[index * 3] = (random() - 0.5) * 20;
        positions[index * 3 + 1] = random() * 12;
        positions[index * 3 + 2] = 8 - random() * 40;
        const color = laneColors[Math.floor(random() * 4) % 4];
        colors[index * 3] = color.r;
        colors[index * 3 + 1] = color.g;
        colors[index * 3 + 2] = color.b;
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      this.confettiPoints = new THREE.Points(
        geometry,
        new THREE.PointsMaterial({
          size: props.confetti.size,
          vertexColors: true,
          transparent: true,
          opacity: 0.9,
          depthWrite: false,
        }),
      );
      this.confettiPoints.visible = false;
      this.scene!.add(this.confettiPoints);
    }
  }

  attachNotes(notes: readonly Note[]): void {
    if (!this.ready || !this.theme) return;
    this.clearNotes();
    const noteSpec = this.theme.scene.note;
    notes.forEach((note) => {
      const mesh = this.createNoteMesh(this.noteMaterials[note.lane]);
      mesh.visible = false;
      mesh.position.set(LANE_X[note.lane], 0.21, SPAWN_Z);
      if (note.chordSize > 1) {
        if (noteSpec.kind === 'coin') {
          mesh.scale.x *= 1.12;
          mesh.scale.y *= 1.12;
        } else {
          mesh.scale.z *= 1.16;
        }
      }
      this.noteGroup.add(mesh);
      this.noteMeshes.set(note.id, mesh);
    });
  }

  clearNotes(): void {
    this.noteMeshes.forEach((mesh) => {
      this.noteGroup.remove(mesh);
      mesh.geometry.dispose();
    });
    this.noteMeshes.clear();
  }

  hideNote(noteId: string): void {
    const mesh = this.noteMeshes.get(noteId);
    if (mesh) mesh.visible = false;
  }

  clearTransientEffects(): void {
    this.bursts.forEach((burst) => burst.dispose());
    this.bursts = [];
    this.padMissFlash = [false, false, false, false];
    this.hitPads.forEach((pad) => pad.scale.set(1, 1, 1));
    this.bulbsDimUntil = 0;
    this.shakeUntil = 0;
    this.dipUntil = 0;
    this.fovPulseStart = -1;
  }

  markLaneMiss(lane: number): void {
    this.padMissFlash[lane] = true;
    const now = performance.now();
    if (this.theme?.key === 'night-signal') this.shakeUntil = now + 33;
    if (this.theme?.key === 'primetime') {
      this.dipUntil = now + 33;
      this.bulbsDimUntil = now + 300;
    }
  }

  clearLaneMiss(lane: number): void {
    this.padMissFlash[lane] = false;
  }

  dualPulse(): void {
    if (this.theme?.key === 'primetime') this.fovPulseStart = performance.now();
  }

  addBurst(lane: number, isMiss: boolean): void {
    if (!this.ready || !this.theme || !this.scene) return;
    const spec = this.theme.scene;
    const laneColor = spec.laneColors[lane];
    const startedAt = performance.now();
    const group = this.trackGroup;

    const makeRing = (color: number, wireframe = false): THREE.Mesh => {
      const mesh = new THREE.Mesh(
        new THREE.TorusGeometry(0.4, wireframe ? 0.02 : 0.03, 7, 30),
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.95,
          depthWrite: false,
          wireframe,
        }),
      );
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(LANE_X[lane], 0.06, HIT_Z);
      return mesh;
    };

    if (spec.burst.hitStyle === 'ink-splat') {
      // Flattened sphere splat: ink in lane color on hit, black blot on miss.
      const splat = new THREE.Mesh(
        new THREE.SphereGeometry(0.5, 16, 12),
        new THREE.MeshBasicMaterial({
          color: isMiss ? spec.burst.missColor : laneColor,
          transparent: true,
          opacity: 0.9,
          depthWrite: false,
        }),
      );
      splat.position.set(LANE_X[lane], 0.05, HIT_Z);
      splat.scale.set(0.3, 0.15 * 0.3, 0.3);
      group.add(splat);
      const ring = isMiss ? null : makeRing(spec.burst.ringColor ?? 0xffffff);
      if (ring) group.add(ring);
      this.bursts.push({
        startedAt,
        duration: isMiss ? 520 : 430,
        update: (progress) => {
          const size = 0.3 + progress * (1.6 - 0.3);
          splat.scale.set(size, size * 0.15, size);
          (splat.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - progress);
          if (ring) {
            const ringScale = 1 + progress * 2.3;
            ring.scale.setScalar(ringScale);
            (ring.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - progress);
            ring.position.y = 0.06 + progress * 0.3;
          }
        },
        dispose: () => {
          group.remove(splat);
          splat.geometry.dispose();
          (splat.material as THREE.Material).dispose();
          if (ring) {
            group.remove(ring);
            ring.geometry.dispose();
            (ring.material as THREE.Material).dispose();
          }
        },
      });
    } else if (spec.burst.hitStyle === 'radar-ping') {
      if (isMiss) {
        // Red wire ring collapsing inward 1.2 -> 0.2 over 520 ms.
        const ring = makeRing(spec.burst.missColor, true);
        ring.scale.setScalar(3.0);
        group.add(ring);
        this.bursts.push({
          startedAt,
          duration: 520,
          update: (progress) => {
            ring.scale.setScalar(3.0 - progress * 2.5);
            (ring.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - progress);
          },
          dispose: () => {
            group.remove(ring);
            ring.geometry.dispose();
            (ring.material as THREE.Material).dispose();
          },
        });
      } else {
        // Expanding flat ring 0.4 -> 1.4 over 430 ms: a radar ping.
        const ring = makeRing(laneColor);
        group.add(ring);
        this.bursts.push({
          startedAt,
          duration: 430,
          update: (progress) => {
            ring.scale.setScalar(1 + progress * 2.5);
            (ring.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - progress);
          },
          dispose: () => {
            group.remove(ring);
            ring.geometry.dispose();
            (ring.material as THREE.Material).dispose();
          },
        });
      }
    } else if (!isMiss) {
      // Primetime hit: gold ring 0.4 -> 1.5 plus 8 cube sparks with gravity.
      const ring = makeRing(spec.burst.ringColor ?? 0xffc73d);
      group.add(ring);
      const sparkGeometry = new THREE.BoxGeometry(0.08, 0.08, 0.08);
      const sparkMaterial = new THREE.MeshBasicMaterial({
        color: laneColor,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
      });
      const sparks: { mesh: THREE.Mesh; vx: number; vy: number; vz: number }[] = [];
      for (let index = 0; index < 8; index += 1) {
        const spark = new THREE.Mesh(sparkGeometry, sparkMaterial);
        spark.position.set(LANE_X[lane], 0.3, HIT_Z);
        group.add(spark);
        const angle = (index / 8) * Math.PI * 2;
        sparks.push({
          mesh: spark,
          vx: Math.cos(angle) * 1.8,
          vy: 2.2 + (index % 3) * 0.4,
          vz: Math.sin(angle) * 1.2,
        });
      }
      this.bursts.push({
        startedAt,
        duration: 430,
        update: (progress) => {
          ring.scale.setScalar(1 + progress * (1.5 / 0.4 - 1));
          (ring.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - progress);
          const t = progress * 0.43;
          sparks.forEach((spark) => {
            spark.mesh.position.set(
              LANE_X[lane] + spark.vx * t,
              0.3 + spark.vy * t - 9 * t * t,
              HIT_Z + spark.vz * t,
            );
          });
          sparkMaterial.opacity = 0.95 * (1 - progress);
        },
        dispose: () => {
          group.remove(ring);
          ring.geometry.dispose();
          (ring.material as THREE.Material).dispose();
          sparks.forEach((spark) => group.remove(spark.mesh));
          sparkGeometry.dispose();
          sparkMaterial.dispose();
        },
      });
    }
    // Primetime miss has no floor burst: the lights die instead
    // (markLaneMiss dims every bulb column for 300 ms).
  }

  private updateGridBars(elapsed: number, travelMs: number): void {
    const spec = this.theme!.scene;
    const firstBeat = Math.floor(elapsed / BEAT_MS) - 1;
    this.gridBars.forEach((bar, index) => {
      const beatIndex = firstBeat + index;
      const beatTime = beatIndex * BEAT_MS;
      const progress = 1 - (beatTime - elapsed) / travelMs;
      const z = SPAWN_Z + progress * TRACK_DISTANCE;
      bar.position.z = z;
      bar.visible = z >= SPAWN_Z && z <= HIT_Z + 1.1;
      const isMeasure = ((beatIndex % 4) + 4) % 4 === 0;
      const material = bar.material as THREE.MeshBasicMaterial;
      const style = isMeasure ? spec.gridMajor : spec.gridMinor;
      material.opacity = style.opacity;
      material.color.setHex(style.color);
    });
  }

  updateActiveNotes(
    notes: readonly Note[],
    visualElapsed: number,
    travelMs: number,
    hitWindowMs: number,
  ): void {
    if (!this.ready || !this.theme) return;
    const noteSpec = this.theme.scene.note;
    notes.forEach((note) => {
      const mesh = this.noteMeshes.get(note.id);
      if (!mesh) return;
      const delta = note.time - visualElapsed;
      const visible = note.state === 'pending' && delta <= travelMs && delta >= -hitWindowMs;
      mesh.visible = visible;
      if (!visible) return;
      const progress = 1 - delta / travelMs;
      mesh.position.z = SPAWN_Z + progress * TRACK_DISTANCE;
      mesh.position.y = 0.21 + Math.sin((visualElapsed + note.time) * 0.008) * 0.018;
      if (noteSpec.kind === 'coin') {
        // Spin around the travel axis at 1 rev / 2 beats.
        mesh.rotation.y = (visualElapsed / (2 * BEAT_MS)) * Math.PI * 2;
      }
    });
  }

  private updateIdleNotes(now: number, reducedMotion: boolean): void {
    const cycle = reducedMotion ? IDLE_CYCLE_MS / 0.3 : IDLE_CYCLE_MS;
    const coin = this.theme!.scene.note.kind === 'coin';
    this.idleNoteMeshes.forEach((mesh, index) => {
      const progress = ((now + index * 463) % cycle) / cycle;
      mesh.position.set(LANE_X[index % 4], 0.21, SPAWN_Z + progress * TRACK_DISTANCE);
      if (coin) mesh.rotation.y = (now / (4 * BEAT_MS)) * Math.PI * 2;
      else mesh.rotation.y = Math.sin(now * 0.0006 + index) * 0.025;
      mesh.visible = true;
    });
  }

  private updateBursts(now: number): void {
    this.bursts = this.bursts.filter((burst) => {
      const progress = (now - burst.startedAt) / burst.duration;
      if (progress >= 1) {
        burst.dispose();
        return false;
      }
      burst.update(progress);
      return true;
    });
  }

  private updateProps(frame: FrameInput, dt: number): void {
    const props = this.theme!.scene.props;
    if (props.kind === 'press-room' && this.dustPoints) {
      const attr = this.dustPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      const array = attr.array as Float32Array;
      const speed = frame.reducedMotion ? props.dust.riseSpeed * 0.3 : props.dust.riseSpeed;
      for (let index = 0; index < array.length; index += 3) {
        array[index + 1] += speed * dt;
        if (array[index + 1] > 12) array[index + 1] = 0;
      }
      attr.needsUpdate = true;
    } else if (props.kind === 'listening-post') {
      // Bulb pulse travels toward the horizon over every 4 beats.
      const beatPhase = (frame.now / BEAT_MS) % 4;
      const active = Math.floor((beatPhase / 4) * 8);
      this.mastBulbs.forEach((bulb) => {
        const material = bulb.material as THREE.MeshStandardMaterial;
        material.emissiveIntensity = bulb.userData.sequenceIndex === active ? 1.6 : 0.2;
      });
      if (this.staticPoints && this.staticBase && !frame.reducedMotion) {
        const attr = this.staticPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
        const array = attr.array as Float32Array;
        const jitter = (this.theme!.scene.props as { staticField: { jitter: number } }).staticField
          .jitter;
        for (let index = 0; index < array.length; index += 1) {
          array[index] = this.staticBase[index] + (Math.random() - 0.5) * 2 * jitter;
        }
        attr.needsUpdate = true;
      }
    } else if (props.kind === 'studio') {
      const dimmed = frame.now < this.bulbsDimUntil;
      // In a round the chase advances one column per beat; idle runs a lazy
      // 4-beat chase.
      const beatCount = frame.inRound
        ? Math.floor(Math.max(0, frame.visualElapsed) / BEAT_MS)
        : Math.floor(frame.now / (BEAT_MS * 4));
      const activeColumn = ((beatCount % 8) + 8) % 8;
      this.bulbColumns.forEach((column, index) => {
        const opacity = dimmed ? 0.1 : index === activeColumn ? 1 : props.bulbBaseOpacity;
        column.forEach((bulb) => {
          (bulb.material as THREE.MeshBasicMaterial).opacity = opacity;
        });
      });
      if (this.confettiPoints) {
        const active = (frame.inRound && frame.sectionIndex === 2) || frame.resultsVisible;
        this.confettiPoints.visible = active;
        if (active) {
          const attr = this.confettiPoints.geometry.getAttribute(
            'position',
          ) as THREE.BufferAttribute;
          const array = attr.array as Float32Array;
          const speed = frame.reducedMotion ? props.confetti.fallSpeed * 0.3 : props.confetti.fallSpeed;
          for (let index = 0; index < array.length; index += 3) {
            array[index + 1] -= speed * dt;
            if (array[index + 1] < 0) array[index + 1] = 12;
          }
          attr.needsUpdate = true;
        }
      }
    }
  }

  private updatePads(frame: FrameInput): void {
    const spec = this.theme!.scene;
    const beatPhase = frame.inRound
      ? (Math.max(0, frame.visualElapsed) % BEAT_MS) / BEAT_MS
      : (frame.now % BEAT_MS) / BEAT_MS;
    this.hitPads.forEach((pad, index) => {
      const pressed = frame.pressedLanes[index];
      const flashing = frame.now < frame.laneFlashUntil[index];
      const missFlash = flashing && this.padMissFlash[index];
      pad.scale.y += ((pressed ? 0.55 : 1) - pad.scale.y) * 0.32;
      pad.scale.x += ((pressed ? 1.08 : 1) - pad.scale.x) * 0.25;
      const material = pad.material as THREE.MeshStandardMaterial;
      material.emissive.setHex(missFlash ? spec.pad.missFlashColor : spec.laneColors[index]);
      const pulse = spec.pad.beatPulse > 0 ? spec.pad.beatPulse * Math.max(0, 1 - beatPhase * 3) : 0;
      material.emissiveIntensity = flashing
        ? spec.pad.flashIntensity
        : pressed
          ? spec.pad.pressedIntensity
          : spec.pad.baseIntensity + pulse;
      if (!flashing) this.padMissFlash[index] = false;
    });
  }

  private updateCamera(frame: FrameInput): void {
    const camera = this.camera!;
    const seconds = frame.now / 1000;
    camera.position.copy(CAMERA_BASE);
    let fov = CAMERA_FOV;

    if (!frame.reducedMotion) {
      switch (this.theme!.scene.camera) {
        case 'press-bob':
          // Gentle press bob at 112 BPM. No shake ever.
          camera.position.y += Math.sin((frame.now / BEAT_MS) * Math.PI * 2) * 0.035;
          break;
        case 'hum':
          camera.position.y += Math.sin(seconds * 40) * 0.006;
          if (frame.now < this.shakeUntil) {
            camera.position.x += (Math.random() - 0.5) * 2 * 0.06;
            camera.position.y += (Math.random() - 0.5) * 2 * 0.06;
          }
          break;
        case 'crane':
          camera.position.x += Math.sin(seconds / 8) * 0.15;
          if (frame.now < this.dipUntil) camera.position.y -= 0.08;
          if (this.fovPulseStart >= 0) {
            const pulse = (frame.now - this.fovPulseStart) / 300;
            if (pulse >= 1) this.fovPulseStart = -1;
            else fov = CAMERA_FOV - 3 * (1 - Math.abs(pulse * 2 - 1));
          }
          break;
      }
    }

    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  }

  render(frame: FrameInput, notes: readonly Note[]): void {
    if (!this.ready || !this.scene || !this.camera || !this.renderer || !this.theme) return;

    const dt = this.lastFrameAt > 0 ? Math.min(0.1, (frame.now - this.lastFrameAt) / 1000) : 0;
    this.lastFrameAt = frame.now;

    this.idleNoteMeshes.forEach((mesh) => {
      mesh.visible = !frame.inRound;
    });
    if (frame.inRound) {
      this.updateActiveNotes(notes, frame.visualElapsed, frame.travelMs, frame.hitWindowMs);
    } else {
      this.updateIdleNotes(frame.now, frame.reducedMotion);
    }

    this.updateGridBars(frame.visualElapsed, frame.inRound ? frame.travelMs : IDLE_TRAVEL_MS);
    this.updateBursts(frame.now);
    this.updatePads(frame);
    this.updateProps(frame, dt);
    this.updateCamera(frame);

    this.renderer.render(this.scene, this.camera);
  }
}
