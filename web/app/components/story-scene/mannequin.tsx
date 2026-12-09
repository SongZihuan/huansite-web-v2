/**
 * 依赖输入：位姿、坐姿/站姿、身份强调色、CEO 标识、是否互动聚焦、玩家位置 ref、动画启用标志与点击回调。
 * 目标输出：C 风格程序化白色关节人偶（成年比例、胶囊与金属球关节、身份色带与极简面罩、无五官），
 *   内置打字/喝咖啡/伸懒腰轮换待机与点击后转头挥手回应，以及前台接待员小码专属全息光环。
 * 任务边界：纯程序化 Three.js 几何与骨骼层级动画，不加载外部模型或贴图。
 */
import { type ThreeEvent, useFrame } from '@react-three/fiber';
import { type MutableRefObject, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { OfficeWalkerState } from '#/lib/story-office-layout.ts';
import { createHologramScanTexture } from './office-textures.ts';
import { usePointerClickCheck } from './pointer-guard.tsx';

type IdleMode = 'typing' | 'coffee' | 'stretch';

type ArmRefs = {
  up: THREE.Group | null;
  el: THREE.Group | null;
};

type LegRefs = {
  thigh: THREE.Group | null;
  knee: THREE.Group | null;
};

function selectIdleMode(localTime: number, seed: number): IdleMode {
  const cycle = 15 + (seed % 5) * 1.4;
  const pos = ((localTime % cycle) + cycle) % cycle;
  if (pos < cycle * 0.62) return 'typing';
  if (pos < cycle * 0.82) return 'coffee';
  return 'stretch';
}

function dampRot(
  obj: THREE.Object3D | null,
  rx: number,
  ry: number,
  rz: number,
  lambda: number,
  dt: number,
): void {
  if (!obj) return;
  obj.rotation.x = THREE.MathUtils.damp(obj.rotation.x, rx, lambda, dt);
  obj.rotation.y = THREE.MathUtils.damp(obj.rotation.y, ry, lambda, dt);
  obj.rotation.z = THREE.MathUtils.damp(obj.rotation.z, rz, lambda, dt);
}

function computeEmployeeGreeting(tt: number, lookYaw: number) {
  const waveLeft = lookYaw > 0;
  const waveUp = -2.25 + Math.sin(tt * 5.2) * 0.24;
  const waveEl = -0.45 + Math.sin(tt * 5.2 + 0.5) * 0.3;
  return {
    torsoX: 0.01,
    torsoY: lookYaw * 0.52,
    headX: -0.02,
    headY: lookYaw * 0.62,
    lUpX: waveLeft ? waveUp : -0.35,
    lUpZ: waveLeft ? -0.38 : -0.1,
    lElX: waveLeft ? waveEl : -0.45,
    rUpX: waveLeft ? -0.35 : waveUp,
    rUpZ: waveLeft ? 0.1 : 0.38,
    rElX: waveLeft ? -0.45 : waveEl,
  };
}

function computeEmployeeTargets(
  mode: IdleMode,
  tt: number,
  greeting: boolean,
  lookYaw: number,
) {
  if (greeting) return computeEmployeeGreeting(tt, lookYaw);
  if (mode === 'coffee') {
    return {
      torsoX: 0.02,
      torsoY: -0.06,
      headX: -0.08 + Math.sin(tt * 1.8) * 0.04,
      headY: -0.1,
      lUpX: -0.95,
      lUpZ: 0.1,
      lElX: -0.65,
      rUpX: -1.45,
      rUpZ: -0.22,
      rElX: -1.55 + Math.sin(tt * 2.2) * 0.08,
    };
  }
  if (mode === 'stretch') {
    return {
      torsoX: -0.12,
      torsoY: 0,
      headX: -0.16,
      headY: Math.sin(tt * 1.1) * 0.12,
      lUpX: -2.75,
      lUpZ: 0.35,
      lElX: -0.25,
      rUpX: -2.75,
      rUpZ: -0.35,
      rElX: -0.25,
    };
  }
  // typing
  return {
    torsoX: 0.08 + Math.sin(tt * 1.3) * 0.015,
    torsoY: 0,
    headX: 0.06 + Math.sin(tt * 1.1) * 0.025,
    headY: Math.sin(tt * 0.7) * 0.18,
    lUpX: -1.08,
    lUpZ: 0.08,
    lElX: -0.82 + Math.sin(tt * 9.2) * 0.08,
    rUpX: -1.08,
    rUpZ: -0.08,
    rElX: -0.82 + Math.sin(tt * 9.2 + 2.1) * 0.08,
  };
}

function computeReceptionTargets(tt: number, greeting: boolean) {
  if (greeting) {
    return {
      torsoX: 0.02 + Math.sin(tt * 1.8) * 0.015,
      torsoY: 0.14,
      headX: Math.sin(tt * 2.1) * 0.035,
      headY: 0.12 + Math.sin(tt * 1.2) * 0.08,
      lUpX: -0.24 + Math.sin(tt * 2.4) * 0.06,
      lUpZ: -0.12,
      lElX: -0.45,
      rUpX: -2.42 + Math.sin(tt * 4.4) * 0.16,
      rUpZ: 0.34 + Math.sin(tt * 4.4) * 0.18,
      rElX: -0.28 + Math.sin(tt * 4.4) * 0.18,
    };
  }
  const gentleWave = Math.sin(tt * 0.45) > 0.45;
  return {
    torsoX: Math.sin(tt * 1.1) * 0.015,
    torsoY: Math.sin(tt * 0.5) * 0.08,
    headX: 0.02 + Math.sin(tt * 0.9) * 0.02,
    headY: Math.sin(tt * 0.65) * 0.22,
    lUpX: -0.14,
    lUpZ: -0.08,
    lElX: -0.22,
    rUpX: gentleWave ? -2.4 + Math.sin(tt * 3.4) * 0.15 : -0.16,
    rUpZ: gentleWave ? 0.34 + Math.sin(tt * 3.4) * 0.15 : 0.08,
    rElX: gentleWave ? -0.28 + Math.sin(tt * 3.4) * 0.16 : -0.24,
  };
}

function computeLookYaw(
  rootPos: readonly [number, number, number],
  rootRotY: number,
  playerPos?: readonly [number, number],
): number {
  if (!playerPos) return 0.45;
  const worldYaw = Math.atan2(
    playerPos[0] - rootPos[0],
    playerPos[1] - rootPos[2],
  );
  let delta = (worldYaw - rootRotY) % (Math.PI * 2);
  if (delta > Math.PI) delta -= Math.PI * 2;
  if (delta < -Math.PI) delta += Math.PI * 2;
  return Math.max(-1.35, Math.min(1.35, delta));
}

function ArmLimb(props: {
  side: -1 | 1;
  bodyMat: THREE.MeshStandardMaterial;
  jointMat: THREE.MeshStandardMaterial;
  refs: MutableRefObject<ArmRefs>;
}) {
  return (
    <group position={[props.side * 0.235, 0.49, 0]}>
      <mesh material={props.jointMat} castShadow>
        <sphereGeometry args={[0.062, 14, 10]} />
      </mesh>
      <group
        ref={(el) => {
          props.refs.current.up = el;
        }}
      >
        <mesh position={[0, -0.165, 0]} material={props.bodyMat} castShadow>
          <capsuleGeometry args={[0.044, 0.21, 6, 12]} />
        </mesh>
        <group
          position={[0, -0.33, 0]}
          ref={(el) => {
            props.refs.current.el = el;
          }}
        >
          <mesh material={props.jointMat} castShadow>
            <sphereGeometry args={[0.048, 12, 10]} />
          </mesh>
          <mesh position={[0, -0.15, 0]} material={props.bodyMat} castShadow>
            <capsuleGeometry args={[0.039, 0.19, 6, 12]} />
          </mesh>
          <mesh position={[0, -0.295, 0]} material={props.bodyMat} castShadow>
            <sphereGeometry args={[0.046, 12, 10]} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

function LegLimb(props: {
  side: -1 | 1;
  seated: boolean;
  bodyMat: THREE.MeshStandardMaterial;
  jointMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
}) {
  const thighRx = props.seated ? -Math.PI / 2 + 0.06 : 0;
  const kneeRx = props.seated ? Math.PI / 2 - 0.1 : 0;
  return (
    <group position={[props.side * 0.1, -0.03, 0]}>
      <mesh material={props.jointMat} castShadow>
        <sphereGeometry args={[0.072, 14, 10]} />
      </mesh>
      <group rotation={[thighRx, 0, 0]}>
        <mesh position={[0, -0.21, 0]} material={props.bodyMat} castShadow>
          <capsuleGeometry args={[0.072, 0.29, 6, 14]} />
        </mesh>
        <group position={[0, -0.43, 0]} rotation={[kneeRx, 0, 0]}>
          <mesh material={props.jointMat} castShadow>
            <sphereGeometry args={[0.058, 12, 10]} />
          </mesh>
          <mesh position={[0, -0.22, 0]} material={props.bodyMat} castShadow>
            <capsuleGeometry args={[0.056, 0.31, 6, 14]} />
          </mesh>
          <mesh
            position={[0, -0.45, 0.05]}
            material={props.accentMat}
            castShadow
          >
            <boxGeometry args={[0.1, 0.06, 0.23]} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

/** 前台接待员小码聚焦时的全息光环（环形发光 + 旋转刻度环 + 垂直扫描线光幕）。 */
export function HolographicHalo(props: { active: boolean; animate: boolean }) {
  const ringRef = useRef<THREE.Mesh>(null);
  const outerRingRef = useRef<THREE.Mesh>(null);
  const cylinderRef = useRef<THREE.Mesh>(null);
  const scanTex = useMemo(() => createHologramScanTexture(), []);

  useEffect(() => () => scanTex.dispose(), [scanTex]);

  useFrame((state, delta) => {
    if (!props.active || !props.animate) return;
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    if (ringRef.current) {
      ringRef.current.rotation.z += dt * 0.85;
      ringRef.current.position.y = 1.08 + Math.sin(t * 2.2) * 0.06;
    }
    if (outerRingRef.current) {
      outerRingRef.current.rotation.z -= dt * 0.45;
    }
    if (cylinderRef.current) {
      scanTex.offset.y = (t * 0.35) % 1;
    }
  });

  if (!props.active) return null;

  return (
    <group>
      {/* 底座发光环 */}
      <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.52, 0.64, 48]} />
        <meshBasicMaterial
          color="#38bdf8"
          transparent
          opacity={0.78}
          toneMapped={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* 悬浮扫描环 */}
      <mesh
        ref={ringRef}
        position={[0, 1.08, 0]}
        rotation={[Math.PI / 2, 0, 0]}
      >
        <torusGeometry args={[0.62, 0.013, 12, 48]} />
        <meshBasicMaterial
          color="#7dd3fc"
          transparent
          opacity={0.82}
          toneMapped={false}
        />
      </mesh>
      {/* 头部外圈金色科技环 */}
      <mesh
        ref={outerRingRef}
        position={[0, 1.72, 0]}
        rotation={[Math.PI / 2 - 0.14, 0, 0]}
      >
        <torusGeometry args={[0.45, 0.01, 10, 36]} />
        <meshBasicMaterial
          color="#ffc233"
          transparent
          opacity={0.85}
          toneMapped={false}
        />
      </mesh>
      {/* 垂直全息扫描线光幕 */}
      <mesh ref={cylinderRef} position={[0, 1.04, 0]}>
        <cylinderGeometry args={[0.62, 0.62, 1.88, 36, 1, true]} />
        <meshBasicMaterial
          map={scanTex}
          transparent
          opacity={0.28}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          side={THREE.DoubleSide}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

export type MannequinFigureProps = {
  readonly position: readonly [number, number, number];
  readonly rotationY: number;
  readonly accentColor: string;
  readonly secondaryColor?: string;
  readonly seated: boolean;
  readonly isCeo?: boolean;
  readonly phaseOffset?: number;
  readonly greeting?: boolean;
  readonly haloActive?: boolean;
  readonly animate: boolean;
  readonly playerPosRef?: MutableRefObject<readonly [number, number]>;
  readonly onClick?: () => void;
  readonly onHoverChange?: (hovered: boolean) => void;
};

export function MannequinFigure(props: MannequinFigureProps) {
  const torsoRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const leftArm = useRef<ArmRefs>({ up: null, el: null });
  const rightArm = useRef<ArmRefs>({ up: null, el: null });

  const bodyMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#f0f2f6',
        roughness: 0.42,
        metalness: 0.04,
      }),
    [],
  );
  const jointMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: props.isCeo ? '#d9a441' : '#9aa3b2',
        roughness: 0.32,
        metalness: props.isCeo ? 0.65 : 0.45,
      }),
    [props.isCeo],
  );
  const accentMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: props.accentColor,
        roughness: 0.38,
        metalness: 0.08,
      }),
    [props.accentColor],
  );
  const trimMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: props.secondaryColor ?? props.accentColor,
        roughness: 0.3,
        metalness: 0.4,
      }),
    [props.secondaryColor, props.accentColor],
  );

  useEffect(() => {
    return () => {
      bodyMat.dispose();
      jointMat.dispose();
      accentMat.dispose();
      trimMat.dispose();
    };
  }, [bodyMat, jointMat, accentMat, trimMat]);

  const phase = props.phaseOffset ?? 0;

  useFrame((state, delta) => {
    const dt = props.animate ? Math.min(delta, 0.05) : 0.25;
    const t = props.animate ? state.clock.elapsedTime : 0;
    const tt = t + phase;

    const targets = props.seated
      ? computeEmployeeTargets(
          selectIdleMode(tt, Math.round(phase * 10)),
          tt,
          Boolean(props.greeting),
          computeLookYaw(
            props.position,
            props.rotationY,
            props.playerPosRef?.current,
          ),
        )
      : computeReceptionTargets(tt, Boolean(props.greeting));

    const lambda = props.animate ? 7.5 : 40;
    dampRot(torsoRef.current, targets.torsoX, targets.torsoY, 0, lambda, dt);
    dampRot(headRef.current, targets.headX, targets.headY, 0, lambda, dt);
    dampRot(leftArm.current.up, targets.lUpX, 0, targets.lUpZ, lambda, dt);
    dampRot(leftArm.current.el, targets.lElX, 0, 0, lambda, dt);
    dampRot(rightArm.current.up, targets.rUpX, 0, targets.rUpZ, lambda, dt);
    dampRot(rightArm.current.el, targets.rElX, 0, 0, lambda, dt);
  });

  const isPointerClick = usePointerClickCheck();
  const handlePointerUp = (event: ThreeEvent<PointerEvent>) => {
    if (!props.onClick || !isPointerClick(event)) return;
    event.stopPropagation();
    props.onClick();
  };

  const handleOver = (event: ThreeEvent<PointerEvent>) => {
    if (!props.onClick) return;
    event.stopPropagation();
    document.body.style.cursor = 'pointer';
    props.onHoverChange?.(true);
  };

  const handleOut = () => {
    document.body.style.cursor = '';
    props.onHoverChange?.(false);
  };

  const hipY = props.seated ? 0.56 : 0.92;

  return (
    <group
      position={[props.position[0], props.position[1], props.position[2]]}
      rotation={[0, props.rotationY, 0]}
      onPointerUp={handlePointerUp}
      onPointerOver={handleOver}
      onPointerOut={handleOut}
    >
      <group position={[0, hipY, 0]}>
        {/* 骨盆 */}
        <mesh material={bodyMat} castShadow>
          <sphereGeometry args={[0.165, 20, 14]} />
        </mesh>

        {/* 上身躯干 */}
        <group ref={torsoRef}>
          <mesh position={[0, 0.31, 0]} material={bodyMat} castShadow>
            <capsuleGeometry args={[0.155, 0.34, 8, 18]} />
          </mesh>
          {/* 身份颜色胸带 */}
          <mesh position={[0, 0.33, 0]} material={accentMat} castShadow>
            <cylinderGeometry args={[0.164, 0.164, 0.1, 24]} />
          </mesh>
          {/* CEO 专属金色细环饰带 */}
          {props.isCeo ? (
            <mesh position={[0, 0.4, 0]} material={trimMat}>
              <cylinderGeometry args={[0.168, 0.168, 0.026, 24]} />
            </mesh>
          ) : null}
          {/* 肩部廓形 */}
          <mesh
            position={[0, 0.51, 0]}
            scale={[1.18, 0.58, 0.8]}
            material={bodyMat}
            castShadow
          >
            <sphereGeometry args={[0.185, 20, 14]} />
          </mesh>
          {/* 颈部金属轴 */}
          <mesh position={[0, 0.65, 0]} material={jointMat} castShadow>
            <cylinderGeometry args={[0.048, 0.058, 0.1, 12]} />
          </mesh>
          {/* 头部（极简椭球 + 弧形面罩，无五官） */}
          <group ref={headRef} position={[0, 0.75, 0]}>
            <mesh
              position={[0, 0.1, 0]}
              scale={[0.9, 1.14, 1]}
              material={bodyMat}
              castShadow
            >
              <sphereGeometry args={[0.114, 24, 18]} />
            </mesh>
            <mesh
              position={[0, 0.1, 0.045]}
              scale={[0.95, 1, 0.9]}
              material={accentMat}
            >
              <sphereGeometry args={[0.098, 20, 14, -0.9, 1.8, 0.9, 1.28]} />
            </mesh>
          </group>

          <ArmLimb
            side={-1}
            bodyMat={bodyMat}
            jointMat={jointMat}
            refs={leftArm}
          />
          <ArmLimb
            side={1}
            bodyMat={bodyMat}
            jointMat={jointMat}
            refs={rightArm}
          />
        </group>

        <LegLimb
          side={-1}
          seated={props.seated}
          bodyMat={bodyMat}
          jointMat={jointMat}
          accentMat={accentMat}
        />
        <LegLimb
          side={1}
          seated={props.seated}
          bodyMat={bodyMat}
          jointMat={jointMat}
          accentMat={accentMat}
        />
      </group>

      {props.isCeo ? (
        <HolographicHalo
          active={Boolean(props.haloActive)}
          animate={props.animate}
        />
      ) : null}
    </group>
  );
}

function WalkLegLimb(props: {
  side: -1 | 1;
  bodyMat: THREE.MeshStandardMaterial;
  jointMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  refs: MutableRefObject<LegRefs>;
}) {
  return (
    <group position={[props.side * 0.1, -0.03, 0]}>
      <mesh material={props.jointMat} castShadow>
        <sphereGeometry args={[0.072, 14, 10]} />
      </mesh>
      <group
        ref={(el) => {
          props.refs.current.thigh = el;
        }}
      >
        <mesh position={[0, -0.21, 0]} material={props.bodyMat} castShadow>
          <capsuleGeometry args={[0.072, 0.29, 6, 14]} />
        </mesh>
        <group
          position={[0, -0.43, 0]}
          ref={(el) => {
            props.refs.current.knee = el;
          }}
        >
          <mesh material={props.jointMat} castShadow>
            <sphereGeometry args={[0.058, 12, 10]} />
          </mesh>
          <mesh position={[0, -0.22, 0]} material={props.bodyMat} castShadow>
            <capsuleGeometry args={[0.056, 0.31, 6, 14]} />
          </mesh>
          <mesh
            position={[0, -0.45, 0.05]}
            material={props.accentMat}
            castShadow
          >
            <boxGeometry args={[0.1, 0.06, 0.23]} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

export type PlayerMannequinProps = {
  readonly walkerRef: MutableRefObject<OfficeWalkerState>;
  readonly facingYawRef: MutableRefObject<number>;
  readonly animate: boolean;
  readonly visible: boolean;
};

function applyPlayerLimbAnimation(
  hip: THREE.Group | null,
  torso: THREE.Group | null,
  head: THREE.Group | null,
  leftArm: ArmRefs,
  rightArm: ArmRefs,
  leftLeg: LegRefs,
  rightLeg: LegRefs,
  cycle: number,
  stride: number,
  idleBreath: number,
  lambda: number,
  dt: number,
): void {
  const walking = stride > 0.05;
  const sinC = Math.sin(cycle);
  const cosC = Math.cos(cycle);
  const hipTargetY =
    0.92 + (walking ? Math.abs(sinC) * 0.042 * stride : idleBreath);
  if (hip) {
    hip.position.y = THREE.MathUtils.damp(
      hip.position.y,
      hipTargetY,
      lambda,
      dt,
    );
  }

  const torsoLean = walking ? 0.08 * stride : idleBreath;
  const torsoTwist = walking ? -sinC * 0.07 * stride : 0;
  dampRot(torso, torsoLean, torsoTwist, 0, lambda, dt);
  dampRot(head, -torsoLean * 0.4, -torsoTwist * 0.6, 0, lambda, dt);

  const legSwing = walking ? sinC * 0.56 * stride : 0;
  const lKnee = walking ? Math.max(0, -cosC) * 0.48 * stride : 0;
  const rKnee = walking ? Math.max(0, cosC) * 0.48 * stride : 0;
  dampRot(leftLeg.thigh, legSwing, 0, 0, lambda, dt);
  dampRot(leftLeg.knee, lKnee, 0, 0, lambda, dt);
  dampRot(rightLeg.thigh, -legSwing, 0, 0, lambda, dt);
  dampRot(rightLeg.knee, rKnee, 0, 0, lambda, dt);

  const armSwing = walking ? sinC * 0.46 * stride : 0;
  const armEl = walking ? -0.26 * stride : -0.14;
  dampRot(leftArm.up, -armSwing, 0, -0.06, lambda, dt);
  dampRot(leftArm.el, armEl, 0, 0, lambda, dt);
  dampRot(rightArm.up, armSwing, 0, 0.06, lambda, dt);
  dampRot(rightArm.el, armEl, 0, 0, lambda, dt);
}

function advanceWalkCycle(
  cycleRef: MutableRefObject<number>,
  animate: boolean,
  speed: number,
  dt: number,
): number {
  if (animate && speed > 0.12) {
    cycleRef.current += dt * (4.2 + speed * 1.45);
  }
  return cycleRef.current;
}

/**
 * 自由走动第三人称模式下的访客小人（与办公室数字员工同属 C 风格白色关节人偶，青色强调带）。
 * 每帧直接读写 ref 驱动位移、转身与步行摆臂迈腿，零堆分配、不触发 React 重渲染，不注册指针命中以避免遮挡点击。
 */
export function PlayerMannequin(props: PlayerMannequinProps) {
  const rootRef = useRef<THREE.Group>(null);
  const hipRef = useRef<THREE.Group>(null);
  const torsoRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const leftArm = useRef<ArmRefs>({ up: null, el: null });
  const rightArm = useRef<ArmRefs>({ up: null, el: null });
  const leftLeg = useRef<LegRefs>({ thigh: null, knee: null });
  const rightLeg = useRef<LegRefs>({ thigh: null, knee: null });
  const walkCycleRef = useRef(0);

  const bodyMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#f0f2f6',
        roughness: 0.4,
        metalness: 0.05,
      }),
    [],
  );
  const jointMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#8c9ab0',
        roughness: 0.32,
        metalness: 0.5,
      }),
    [],
  );
  const accentMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        roughness: 0.32,
        metalness: 0.12,
      }),
    [],
  );

  useEffect(() => {
    return () => {
      bodyMat.dispose();
      jointMat.dispose();
      accentMat.dispose();
    };
  }, [bodyMat, jointMat, accentMat]);

  useFrame((state, delta) => {
    const root = rootRef.current;
    if (!root) return;
    root.visible = props.visible;
    if (!props.visible) return;

    const walker = props.walkerRef.current;
    root.position.set(walker.x, 0, walker.z);
    root.rotation.y = props.facingYawRef.current;

    const dt = props.animate ? Math.min(delta, 0.05) : 0.25;
    const cycle = advanceWalkCycle(
      walkCycleRef,
      props.animate,
      walker.speed,
      dt,
    );
    const idleBreath = props.animate
      ? Math.sin(state.clock.elapsedTime * 1.7) * 0.015
      : 0;
    applyPlayerLimbAnimation(
      hipRef.current,
      torsoRef.current,
      headRef.current,
      leftArm.current,
      rightArm.current,
      leftLeg.current,
      rightLeg.current,
      cycle,
      Math.min(1, walker.speed / 3.4),
      idleBreath,
      props.animate ? 11 : 40,
      dt,
    );
  });

  return (
    <group
      ref={rootRef}
      position={[props.walkerRef.current.x, 0, props.walkerRef.current.z]}
      rotation={[0, props.facingYawRef.current, 0]}
      visible={props.visible}
    >
      {/* 脚下轻量青色落点环，帮助在第三人称视角里自然定位人物位置 */}
      <mesh position={[0, 0.016, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.22, 0.3, 28]} />
        <meshBasicMaterial
          color="#38bdf8"
          transparent
          opacity={0.38}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <group ref={hipRef} position={[0, 0.92, 0]}>
        <mesh material={bodyMat} castShadow>
          <sphereGeometry args={[0.165, 18, 12]} />
        </mesh>
        <group ref={torsoRef}>
          <mesh position={[0, 0.31, 0]} material={bodyMat} castShadow>
            <capsuleGeometry args={[0.155, 0.34, 8, 16]} />
          </mesh>
          <mesh position={[0, 0.33, 0]} material={accentMat} castShadow>
            <cylinderGeometry args={[0.164, 0.164, 0.1, 24]} />
          </mesh>
          <mesh
            position={[0, 0.51, 0]}
            scale={[1.18, 0.58, 0.8]}
            material={bodyMat}
            castShadow
          >
            <sphereGeometry args={[0.185, 18, 12]} />
          </mesh>
          <mesh position={[0, 0.65, 0]} material={jointMat} castShadow>
            <cylinderGeometry args={[0.048, 0.058, 0.1, 12]} />
          </mesh>
          <group ref={headRef} position={[0, 0.75, 0]}>
            <mesh
              position={[0, 0.1, 0]}
              scale={[0.9, 1.14, 1]}
              material={bodyMat}
              castShadow
            >
              <sphereGeometry args={[0.114, 22, 16]} />
            </mesh>
            <mesh
              position={[0, 0.1, 0.045]}
              scale={[0.95, 1, 0.9]}
              material={accentMat}
            >
              <sphereGeometry args={[0.098, 18, 12, -0.9, 1.8, 0.9, 1.28]} />
            </mesh>
          </group>
          <ArmLimb
            side={-1}
            bodyMat={bodyMat}
            jointMat={jointMat}
            refs={leftArm}
          />
          <ArmLimb
            side={1}
            bodyMat={bodyMat}
            jointMat={jointMat}
            refs={rightArm}
          />
        </group>
        <WalkLegLimb
          side={-1}
          bodyMat={bodyMat}
          jointMat={jointMat}
          accentMat={accentMat}
          refs={leftLeg}
        />
        <WalkLegLimb
          side={1}
          bodyMat={bodyMat}
          jointMat={jointMat}
          accentMat={accentMat}
          refs={rightLeg}
        />
      </group>
    </group>
  );
}
