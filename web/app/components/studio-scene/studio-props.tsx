/**
 * 依赖输入：性能档位、显示器代码贴图控制器、副屏遥测数据、悬停状态与进入世界回调。
 * 目标输出：深夜工程师书桌的程序化 3D 道具集合（暗木桌面、主副显示器、机械键盘、台灯、陶瓷杯、声卡、夜窗天际线）。
 * 任务边界：复用 desk-hardware 程序化硬件组件，处理主屏悬停与点击进入世界事件，不管理镜头动画。
 */
import { type ThreeEvent, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import type * as THREE from 'three';
import type { PerformanceTier } from '#/lib/scene-performance.ts';
import {
  AcousticSlats,
  ArchitectDeskLamp,
  AudioDac,
  CoffeeMugWithSteam,
  type GlowRef,
  MechanicalKeyboard,
  NightCityBackdrop,
  useGlowColor,
  WirelessMouse,
} from './desk-hardware.tsx';
import {
  type CodeScreenController,
  createDeskWoodTexture,
  createSideScreenTexture,
  type StudioTelemetry,
} from './screen-texture.ts';

export function StudioProps(props: {
  tier: PerformanceTier;
  screenController: CodeScreenController;
  telemetry: StudioTelemetry;
  hovered: boolean;
  screenEmissive: number;
  glowRef: GlowRef;
  interactive: boolean;
  onHoverChange: (hovered: boolean) => void;
  onEnterPortal: () => void;
}) {
  const invalidate = useThree((state) => state.invalidate);
  const deskTexture = useMemo(() => createDeskWoodTexture(), []);
  const sideScreenTexture = useMemo(
    () => createSideScreenTexture(props.telemetry),
    [props.telemetry],
  );
  const screenMaterialRef = useRef<THREE.MeshBasicMaterial>(null);
  const sideScreenMaterialRef = useRef<THREE.MeshBasicMaterial>(null);
  useGlowColor(screenMaterialRef, props.glowRef);
  useGlowColor(sideScreenMaterialRef, props.glowRef);

  // 悬停主屏时改过鼠标样式，卸载时还原，避免离开首页后仍是手型。
  useEffect(() => {
    return () => {
      document.body.style.cursor = '';
    };
  }, []);

  useEffect(() => {
    return () => {
      deskTexture.dispose();
    };
  }, [deskTexture]);

  useEffect(() => {
    invalidate();
    return () => {
      sideScreenTexture.dispose();
    };
  }, [sideScreenTexture, invalidate]);

  const handleScreenOver = (e: ThreeEvent<PointerEvent>) => {
    if (!props.interactive) return;
    e.stopPropagation();
    props.onHoverChange(true);
    document.body.style.cursor = 'pointer';
  };

  const handleScreenOut = () => {
    props.onHoverChange(false);
    document.body.style.cursor = '';
  };

  const handleScreenDown = (e: ThreeEvent<PointerEvent>) => {
    if (!props.interactive || e.button !== 0) return;
    e.stopPropagation();
    document.body.style.cursor = '';
    props.onEnterPortal();
  };

  return (
    <group>
      {/* Smoked walnut desk surface */}
      <mesh position={[0, -0.04, 0.08]} receiveShadow>
        <boxGeometry args={[3.6, 0.08, 1.75]} />
        <meshStandardMaterial
          map={deskTexture}
          roughness={0.52}
          metalness={0.08}
        />
      </mesh>
      {/* Chamfered brushed steel desk front trim */}
      <mesh position={[0, -0.04, 0.96]}>
        <boxGeometry args={[3.6, 0.072, 0.012]} />
        <meshStandardMaterial
          color="#2b3444"
          metalness={0.85}
          roughness={0.28}
        />
      </mesh>
      {/* Matte charcoal leather desk mat */}
      <mesh position={[0.04, 0.004, 0.22]} receiveShadow>
        <boxGeometry args={[1.68, 0.008, 0.72]} />
        <meshStandardMaterial
          color="#10151e"
          roughness={0.88}
          metalness={0.05}
        />
      </mesh>

      {/* Studio back wall left & right framing a wide dark night window */}
      <mesh position={[-2.15, 1.0, -1.32]} receiveShadow>
        <boxGeometry args={[2.1, 3.2, 0.08]} />
        <meshStandardMaterial color="#0b1019" roughness={0.88} />
      </mesh>
      <mesh position={[2.25, 1.0, -1.32]} receiveShadow>
        <boxGeometry args={[1.9, 3.2, 0.08]} />
        <meshStandardMaterial color="#0b1019" roughness={0.88} />
      </mesh>
      <mesh position={[0.1, -0.55, -1.32]}>
        <boxGeometry args={[2.6, 1.1, 0.08]} />
        <meshStandardMaterial color="#0a0f18" roughness={0.88} />
      </mesh>
      <mesh position={[0.1, 2.35, -1.32]}>
        <boxGeometry args={[2.6, 0.7, 0.08]} />
        <meshStandardMaterial color="#0a0f18" roughness={0.88} />
      </mesh>
      {/* Window steel mullions */}
      <mesh position={[0.1, 1.0, -1.29]}>
        <boxGeometry args={[0.045, 2.2, 0.06]} />
        <meshStandardMaterial color="#1b2230" metalness={0.7} roughness={0.4} />
      </mesh>
      <mesh position={[0.1, 1.25, -1.29]}>
        <boxGeometry args={[2.45, 0.04, 0.06]} />
        <meshStandardMaterial color="#1b2230" metalness={0.7} roughness={0.4} />
      </mesh>
      {/* Subtle window glass sheen */}
      <mesh position={[0.1, 1.0, -1.33]}>
        <planeGeometry args={[2.45, 2.15]} />
        <meshPhysicalMaterial
          color="#132238"
          transparent
          opacity={0.22}
          roughness={0.08}
          metalness={0.1}
        />
      </mesh>

      <AcousticSlats />
      <NightCityBackdrop glowRef={props.glowRef} />

      {/* HERO WIDESCREEN MONITOR */}
      <group position={[0, 0.56, -0.36]}>
        {/* Anodized aluminum stand base */}
        <mesh position={[0, -0.548, -0.02]} castShadow receiveShadow>
          <boxGeometry args={[0.42, 0.018, 0.24]} />
          <meshStandardMaterial
            color="#1c2330"
            metalness={0.86}
            roughness={0.24}
          />
        </mesh>
        {/* Stand neck */}
        <mesh position={[0, -0.28, -0.07]} rotation={[0.08, 0, 0]} castShadow>
          <boxGeometry args={[0.075, 0.54, 0.036]} />
          <meshStandardMaterial
            color="#202838"
            metalness={0.84}
            roughness={0.26}
          />
        </mesh>
        {/* Monitor outer aluminum chassis */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[1.34, 0.79, 0.048]} />
          <meshStandardMaterial
            color="#121722"
            metalness={0.78}
            roughness={0.26}
          />
        </mesh>
        {/* Subtle luminous frame rim when hovered */}
        <mesh position={[0, 0, 0.022]}>
          <boxGeometry args={[1.31, 0.76, 0.006]} />
          <meshStandardMaterial
            color="#0b1018"
            emissive={props.hovered ? '#38bdf8' : '#0f2744'}
            emissiveIntensity={props.hovered ? 0.9 : 0.25}
            roughness={0.35}
          />
        </mesh>
        {/* Live self-luminous code OLED panel (meshBasicMaterial avoids pointLight glare blob) */}
        <mesh
          position={[0, 0, 0.027]}
          onPointerOver={handleScreenOver}
          onPointerOut={handleScreenOut}
          onPointerDown={handleScreenDown}
        >
          <planeGeometry args={[1.26, 0.72]} />
          <meshBasicMaterial
            ref={screenMaterialRef}
            map={props.screenController.texture}
            toneMapped={false}
          />
        </mesh>
        {/* Power indicator LED */}
        <mesh position={[0.58, -0.378, 0.026]}>
          <boxGeometry args={[0.026, 0.005, 0.004]} />
          <meshBasicMaterial color={props.hovered ? '#38bdf8' : '#34d399'} />
        </mesh>
      </group>

      {/* SECONDARY VERTICAL TELEMETRY MONITOR */}
      <group position={[-1.02, 0.49, -0.18]} rotation={[0, 0.36, 0]}>
        <mesh position={[0, -0.478, -0.02]} receiveShadow>
          <boxGeometry args={[0.24, 0.016, 0.18]} />
          <meshStandardMaterial
            color="#1b222e"
            metalness={0.82}
            roughness={0.28}
          />
        </mesh>
        <mesh position={[0, -0.24, -0.045]}>
          <boxGeometry args={[0.045, 0.46, 0.028]} />
          <meshStandardMaterial
            color="#1f2735"
            metalness={0.82}
            roughness={0.28}
          />
        </mesh>
        <mesh castShadow>
          <boxGeometry args={[0.46, 0.72, 0.036]} />
          <meshStandardMaterial
            color="#111621"
            metalness={0.76}
            roughness={0.3}
          />
        </mesh>
        <mesh position={[0, 0, 0.02]}>
          <planeGeometry args={[0.42, 0.67]} />
          <meshBasicMaterial
            ref={sideScreenMaterialRef}
            map={sideScreenTexture}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* MECHANICAL KEYBOARD + WIRELESS MOUSE + AUDIO DAC */}
      <MechanicalKeyboard />
      <WirelessMouse />
      <AudioDac />

      {/* HARDCOVER NOTEBOOKS + PEN */}
      <group position={[-0.78, 0.012, 0.25]} rotation={[0, 0.22, 0]}>
        <mesh position={[0, 0.01, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.24, 0.02, 0.31]} />
          <meshStandardMaterial color="#1b2230" roughness={0.78} />
        </mesh>
        <mesh
          position={[0.015, 0.028, -0.01]}
          rotation={[0, -0.1, 0]}
          castShadow
        >
          <boxGeometry args={[0.22, 0.016, 0.29]} />
          <meshStandardMaterial color="#272d3a" roughness={0.72} />
        </mesh>
        <mesh position={[0.03, 0.042, 0.01]} rotation={[0, 0.28, Math.PI / 2]}>
          <cylinderGeometry args={[0.005, 0.005, 0.18, 10]} />
          <meshStandardMaterial
            color="#94a3b8"
            metalness={0.88}
            roughness={0.22}
          />
        </mesh>
      </group>

      <CoffeeMugWithSteam animate={props.tier !== 'demand'} />
      <ArchitectDeskLamp glowRef={props.glowRef} />
    </group>
  );
}
