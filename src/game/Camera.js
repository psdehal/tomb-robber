import * as THREE from 'three';
import { CONFIG } from '../config.js';

export class OrbitCamera {
  constructor() {
    this.camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 200);
    this.distance = CONFIG.CAM_DISTANCE;
    this.pitch = CONFIG.CAM_DEFAULT_PITCH;
    this.yaw = 0;                 // current camera yaw (auto-follows player)
    this._manualYawOffset = 0;    // extra offset from right-mouse drag
    this._manualDecay = 0;        // timer for releasing manual offset
    this.target = new THREE.Vector3();
    this._pos = new THREE.Vector3();
    this._playerYaw = 0;          // player's facing direction

    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
    });
  }

  /** Right-mouse drag adds a temporary manual offset */
  rotate(dx, dy) {
    this._manualYawOffset -= dx * CONFIG.CAM_ROTATE_SPEED;
    this.pitch = THREE.MathUtils.clamp(
      this.pitch + dy * CONFIG.CAM_ROTATE_SPEED,
      CONFIG.CAM_MIN_PITCH,
      CONFIG.CAM_MAX_PITCH
    );
    this._manualDecay = 0.8; // hold the manual offset briefly after releasing
  }

  /** Called when right mouse is released */
  onRightMouseUp() {
    // _manualDecay will cause the offset to smoothly return to 0
  }

  update(playerPos, playerRotationY, dt, isRightDown) {
    // track the player's facing yaw
    this._playerYaw = playerRotationY + Math.PI; // behind = opposite of facing

    // decay the manual offset back to zero when not dragging
    if (!isRightDown) {
      if (this._manualDecay > 0) {
        this._manualDecay -= dt;
      } else {
        // smoothly lerp manual offset back to 0
        this._manualYawOffset *= (1 - 1.5 * dt);
        if (Math.abs(this._manualYawOffset) < 0.005) this._manualYawOffset = 0;
      }
    }

    // target yaw = behind player + any manual offset
    const targetYaw = this._playerYaw + this._manualYawOffset;

    // smoothly lerp camera yaw toward target (dt-based for frame-rate independence)
    let diff = targetYaw - this.yaw;
    // normalize to [-PI, PI]
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.yaw += diff * CONFIG.CAM_YAW_LERP * dt;

    // target position (player + Y offset), also dt-smoothed
    this._pos.set(playerPos.x, playerPos.y + CONFIG.CAM_Y_OFFSET, playerPos.z);
    const posLerp = 1 - Math.exp(-4.0 * dt); // smooth exponential ease
    this.target.lerp(this._pos, posLerp);

    const cp = Math.cos(this.pitch);
    const sp = Math.sin(this.pitch);
    const sy = Math.sin(this.yaw);
    const cy = Math.cos(this.yaw);

    this.camera.position.set(
      this.target.x + this.distance * sy * cp,
      this.target.y + this.distance * sp,
      this.target.z + this.distance * cy * cp
    );
    this.camera.lookAt(this.target);
  }

  /** Forward direction projected onto XZ plane (normalized). */
  getForward(out) {
    this.camera.getWorldDirection(out);
    out.y = 0;
    out.normalize();
    return out;
  }
}
