import * as THREE from 'three';
import { PBRMaterialLibrary } from '../assets/PBRMaterialLibrary';
import { PhysicsManager } from '../engine/PhysicsManager';
import { BuildingManager, VillageLandmark } from './BuildingManager';
import { DayNightSystem } from './DayNightSystem';
import { TerrainManager } from './TerrainManager';
import { VegetationManager } from './VegetationManager';
import { WeatherSystem } from './WeatherSystem';

/**
 * Unified 3D South Indian Telugu Village world container, owning the shared
 * PBRMaterialLibrary, PBR terrain, South Indian architecture, wind-animated
 * vegetation, golden-hour lighting, weather, and mission waypoint beacon.
 */
export class VillageWorld {
  public readonly pbr: PBRMaterialLibrary;
  public readonly terrain: TerrainManager;
  public readonly buildings: BuildingManager;
  public readonly vegetation: VegetationManager;
  public readonly dayNight: DayNightSystem;
  public readonly weather: WeatherSystem;

  private waypointGroup = new THREE.Group();
  private waypointRing: THREE.Mesh;
  private waypointBeam: THREE.Mesh;

  constructor(scene: THREE.Scene, physics: PhysicsManager, maxAniso = 4) {
    this.pbr = new PBRMaterialLibrary(maxAniso);
    this.dayNight = new DayNightSystem(scene);
    this.terrain = new TerrainManager(this.pbr, maxAniso);
    this.buildings = new BuildingManager(physics, this.pbr);
    this.vegetation = new VegetationManager(physics, this.pbr);
    this.weather = new WeatherSystem();

    scene.add(this.terrain.group);
    scene.add(this.buildings.group);
    scene.add(this.vegetation.group);
    scene.add(this.weather.group);

    // Mission Waypoint Beacon (subtle golden rotating ring + soft light pillar)
    const ringGeo = new THREE.RingGeometry(1.2, 1.72, 32);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    });
    this.waypointRing = new THREE.Mesh(ringGeo, ringMat);
    this.waypointRing.position.y = 0.08;

    const beamGeo = new THREE.CylinderGeometry(0.16, 0.8, 15, 14, 1, true);
    beamGeo.translate(0, 7.5, 0);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.2,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.waypointBeam = new THREE.Mesh(beamGeo, beamMat);

    this.waypointGroup.add(this.waypointRing, this.waypointBeam);
    this.waypointGroup.visible = false;
    scene.add(this.waypointGroup);
  }

  public getLandmarks(): VillageLandmark[] {
    return this.buildings.landmarks;
  }

  public setMissionWaypoint(pos: { x: number; z: number } | null): void {
    if (!pos) {
      this.waypointGroup.visible = false;
      return;
    }
    this.waypointGroup.visible = true;
    this.waypointGroup.position.set(pos.x, 0, pos.z);
  }

  public update(
    dt: number,
    elapsed: number,
    scene: THREE.Scene,
    renderer: THREE.WebGLRenderer,
    playerPos: THREE.Vector3,
    fogPresetScale: number,
    onFireworkPop?: () => void
  ): void {
    this.terrain.update(elapsed);
    this.vegetation.update(elapsed);
    this.dayNight.update(
      dt,
      scene,
      renderer,
      playerPos,
      fogPresetScale * this.weather.getFogMultiplier()
    );
    this.buildings.update(dt, this.dayNight.getNightFactor());
    this.weather.update(dt, playerPos, onFireworkPop);

    if (this.waypointGroup.visible) {
      const pulse = 1 + Math.sin(elapsed * 4.2) * 0.14;
      this.waypointRing.scale.set(pulse, pulse, 1);
      this.waypointBeam.rotation.y += dt * 1.4;
    }
  }

  public dispose(): void {
    this.terrain.dispose();
    this.buildings.dispose();
    this.vegetation.dispose();
    this.dayNight.dispose();
    this.weather.dispose();
    this.waypointRing.geometry.dispose();
    (this.waypointRing.material as THREE.Material).dispose();
    this.waypointBeam.geometry.dispose();
    (this.waypointBeam.material as THREE.Material).dispose();
    this.pbr.dispose();
  }
}
