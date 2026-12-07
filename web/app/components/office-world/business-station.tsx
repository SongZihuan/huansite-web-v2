/**
 * 依赖输入：单个 Business 数据、工位序号、是否选中状态、性能档位与点击选中回调。
 * 目标输出：与首页同一暗场工业美学的成熟业务工位（深胡桃木与阳极氧化铝书桌、双屏业务自发光终端、机械键盘、台灯与专属硬件道具）。
 * 任务边界：复用 studio-scene 的桌面材质与硬件组件，处理工位悬停指针与点击选中，不持有全局路由状态。
 */
import type { ThreeEvent } from '@react-three/fiber';
import { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import {
  ArchitectDeskLamp,
  AudioDac,
  CoffeeMugWithSteam,
  createDeskWoodTexture,
  MechanicalKeyboard,
  WirelessMouse,
} from '#/components/studio-scene/index.ts';
import type { Business, ToyAccent } from '#/lib/businesses.ts';
import type { PerformanceTier } from '#/lib/scene-performance.ts';
import { createBusinessScreens } from './office-textures.ts';

const ACCENT_HEX: Record<ToyAccent, string> = {
  yellow: '#f59e0b',
  blue: '#38bdf8',
  red: '#fb7185',
  green: '#34d399',
};

const DESK_Y = 0.72;

function DeskFrame(props: {
  woodTexture: THREE.CanvasTexture;
  accent: string;
  active: boolean;
}) {
  return (
    <group>
      {/* Smoked walnut desktop slab */}
      <mesh position={[0, DESK_Y - 0.032, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.16, 0.064, 1.04]} />
        <meshStandardMaterial
          map={props.woodTexture}
          roughness={0.5}
          metalness={0.08}
        />
      </mesh>
      {/* Brushed steel front chamfer strip */}
      <mesh position={[0, DESK_Y - 0.032, 0.525]}>
        <boxGeometry args={[2.16, 0.056, 0.01]} />
        <meshStandardMaterial
          color="#2a3342"
          metalness={0.86}
          roughness={0.26}
        />
      </mesh>
      {/* Recessed front under-lip accent LED strip */}
      <mesh position={[0, DESK_Y - 0.068, 0.49]}>
        <boxGeometry args={[1.82, 0.008, 0.012]} />
        <meshBasicMaterial
          color={props.accent}
          transparent
          opacity={props.active ? 0.92 : 0.34}
          toneMapped={false}
        />
      </mesh>
      {/* Matte charcoal leather desk mat */}
      <mesh position={[0, DESK_Y + 0.004, 0.12]} receiveShadow>
        <boxGeometry args={[1.28, 0.008, 0.54]} />
        <meshStandardMaterial
          color="#0f141d"
          roughness={0.88}
          metalness={0.05}
        />
      </mesh>
      {/* Architectural steel trestle legs (left & right) */}
      {[-0.96, 0.96].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh position={[0, 0.34, -0.4]} castShadow receiveShadow>
            <boxGeometry args={[0.045, 0.68, 0.045]} />
            <meshStandardMaterial
              color="#141a24"
              metalness={0.84}
              roughness={0.3}
            />
          </mesh>
          <mesh position={[0, 0.34, 0.4]} castShadow receiveShadow>
            <boxGeometry args={[0.045, 0.68, 0.045]} />
            <meshStandardMaterial
              color="#141a24"
              metalness={0.84}
              roughness={0.3}
            />
          </mesh>
          <mesh position={[0, 0.025, 0]} receiveShadow>
            <boxGeometry args={[0.05, 0.032, 0.88]} />
            <meshStandardMaterial
              color="#18202c"
              metalness={0.86}
              roughness={0.28}
            />
          </mesh>
          <mesh position={[0, 0.64, 0]}>
            <boxGeometry args={[0.04, 0.036, 0.84]} />
            <meshStandardMaterial
              color="#141a24"
              metalness={0.84}
              roughness={0.3}
            />
          </mesh>
        </group>
      ))}
      {/* Rear modesty crossbar */}
      <mesh position={[0, 0.56, -0.4]}>
        <boxGeometry args={[1.92, 0.05, 0.03]} />
        <meshStandardMaterial
          color="#141a24"
          metalness={0.82}
          roughness={0.32}
        />
      </mesh>
    </group>
  );
}

function FloorSelectionHalo(props: {
  accent: string;
  selected: boolean;
  hovered: boolean;
}) {
  const opacity = props.selected ? 0.85 : props.hovered ? 0.52 : 0.18;
  return (
    <group position={[0, 0.008, 0]}>
      {/* Sleek architectural floor light frame under desk */}
      <mesh position={[0, 0, 0.56]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.22, props.selected ? 0.032 : 0.02]} />
        <meshBasicMaterial
          color={props.accent}
          transparent
          opacity={opacity}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[0, 0, -0.56]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.22, 0.018]} />
        <meshBasicMaterial
          color={props.accent}
          transparent
          opacity={opacity * 0.65}
          toneMapped={false}
        />
      </mesh>
      {[-1.11, 1.11].map((x) => (
        <mesh key={x} position={[x, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.018, 1.14]} />
          <meshBasicMaterial
            color={props.accent}
            transparent
            opacity={opacity * 0.72}
            toneMapped={false}
          />
        </mesh>
      ))}
      {/* Subtle floor bounce glow plane when selected */}
      {props.selected ? (
        <mesh position={[0, -0.002, 0.05]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[2.16, 1.08]} />
          <meshBasicMaterial
            color={props.accent}
            transparent
            opacity={0.07}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      ) : null}
    </group>
  );
}

function SmartphoneDock(props: { accent: string }) {
  return (
    <group position={[-0.64, DESK_Y, 0.14]} rotation={[0, 0.34, 0]}>
      {/* Machined aluminum dock base */}
      <mesh position={[0, 0.012, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.095, 0.024, 0.085]} />
        <meshStandardMaterial
          color="#1c2432"
          metalness={0.88}
          roughness={0.24}
        />
      </mesh>
      {/* Smartphone body resting on dock */}
      <group position={[0, 0.092, -0.005]} rotation={[-0.24, 0, 0]}>
        <mesh castShadow>
          <boxGeometry args={[0.082, 0.165, 0.012]} />
          <meshStandardMaterial
            color="#111722"
            metalness={0.85}
            roughness={0.2}
          />
        </mesh>
        <mesh position={[0, 0, 0.007]}>
          <planeGeometry args={[0.072, 0.15]} />
          <meshBasicMaterial
            color={props.accent}
            transparent
            opacity={0.48}
            toneMapped={false}
          />
        </mesh>
      </group>
    </group>
  );
}

function InvestLedgerPad(props: { accent: string }) {
  return (
    <group position={[0.64, DESK_Y + 0.01, 0.22]} rotation={[0, -0.26, 0]}>
      {/* Matte dark tablet / financial scratchpad */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[0.21, 0.014, 0.27]} />
        <meshStandardMaterial
          color="#171e2b"
          metalness={0.68}
          roughness={0.32}
        />
      </mesh>
      <mesh position={[0, 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.18, 0.24]} />
        <meshStandardMaterial
          color="#0a101b"
          emissive={props.accent}
          emissiveIntensity={0.22}
          roughness={0.25}
        />
      </mesh>
      {/* Brushed aluminum stylus */}
      <mesh position={[0.07, 0.013, 0.02]} rotation={[0, 0.18, Math.PI / 2]}>
        <cylinderGeometry args={[0.0045, 0.0045, 0.16, 10]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.9} roughness={0.2} />
      </mesh>
    </group>
  );
}

function bezelGlowIntensity(selected: boolean, hovered: boolean): number {
  if (selected) return 0.88;
  return hovered ? 0.55 : 0.2;
}

function poolLightIntensity(selected: boolean, hovered: boolean): number {
  if (selected) return 2.4;
  return hovered ? 1.6 : 0.9;
}

function StationMonitors(props: {
  mainX: number;
  sideX: number;
  sideRotY: number;
  accent: string;
  selected: boolean;
  hovered: boolean;
  mainMap: THREE.CanvasTexture;
  sideMap: THREE.CanvasTexture;
}) {
  const emissiveIntensity = bezelGlowIntensity(props.selected, props.hovered);
  return (
    <>
      <group position={[props.mainX, DESK_Y + 0.44, -0.24]}>
        <mesh position={[0, -0.43, -0.02]} castShadow receiveShadow>
          <boxGeometry args={[0.34, 0.016, 0.2]} />
          <meshStandardMaterial
            color="#1c2330"
            metalness={0.86}
            roughness={0.24}
          />
        </mesh>
        <mesh position={[0, -0.22, -0.055]} rotation={[0.07, 0, 0]} castShadow>
          <boxGeometry args={[0.062, 0.42, 0.03]} />
          <meshStandardMaterial
            color="#202838"
            metalness={0.84}
            roughness={0.26}
          />
        </mesh>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[1.06, 0.62, 0.042]} />
          <meshStandardMaterial
            color="#121722"
            metalness={0.8}
            roughness={0.26}
          />
        </mesh>
        <mesh position={[0, 0, 0.019]}>
          <boxGeometry args={[1.03, 0.59, 0.006]} />
          <meshStandardMaterial
            color="#0b1018"
            emissive={props.accent}
            emissiveIntensity={emissiveIntensity}
            roughness={0.32}
          />
        </mesh>
        <mesh position={[0, 0, 0.024]}>
          <planeGeometry args={[0.99, 0.55]} />
          <meshBasicMaterial map={props.mainMap} toneMapped={false} />
        </mesh>
        <mesh position={[0.45, -0.296, 0.023]}>
          <boxGeometry args={[0.024, 0.005, 0.004]} />
          <meshBasicMaterial color={props.accent} />
        </mesh>
      </group>

      <group
        position={[props.sideX, DESK_Y + 0.39, -0.11]}
        rotation={[0, props.sideRotY, 0]}
      >
        <mesh position={[0, -0.38, -0.02]} receiveShadow>
          <boxGeometry args={[0.2, 0.014, 0.16]} />
          <meshStandardMaterial
            color="#1b222e"
            metalness={0.82}
            roughness={0.28}
          />
        </mesh>
        <mesh position={[0, -0.19, -0.038]}>
          <boxGeometry args={[0.038, 0.36, 0.024]} />
          <meshStandardMaterial
            color="#1f2735"
            metalness={0.82}
            roughness={0.28}
          />
        </mesh>
        <mesh castShadow>
          <boxGeometry args={[0.37, 0.56, 0.032]} />
          <meshStandardMaterial
            color="#111621"
            metalness={0.78}
            roughness={0.28}
          />
        </mesh>
        <mesh position={[0, 0, 0.018]}>
          <planeGeometry args={[0.335, 0.52]} />
          <meshBasicMaterial map={props.sideMap} toneMapped={false} />
        </mesh>
      </group>
    </>
  );
}

function StationPeripherals(props: {
  isLeft: boolean;
  mainX: number;
  accent: string;
  active: boolean;
  tier: PerformanceTier;
}) {
  const lampX = props.isLeft ? 0.98 : -0.98;
  const lampRotY = props.isLeft ? -0.24 : 2.35;
  const beamColor = props.isLeft ? '#ffba6b' : '#7dd3fc';
  return (
    <>
      <MechanicalKeyboard
        position={[props.mainX - 0.04, DESK_Y + 0.008, 0.2]}
        rotation={[0.07, 0.02, 0]}
        scale={0.86}
        accentColor={props.accent}
      />
      <WirelessMouse
        position={[props.mainX + 0.34, DESK_Y + 0.016, 0.21]}
        rotation={[0, -0.12, 0]}
        scale={0.86}
      />
      <ArchitectDeskLamp
        position={[lampX, DESK_Y, -0.3]}
        rotation={[0, lampRotY, 0]}
        scale={0.78}
        beamColor={beamColor}
        beamOpacity={props.active ? 0.16 : 0.1}
      />
      {props.isLeft ? (
        <>
          <CoffeeMugWithSteam
            animate={props.tier !== 'demand'}
            position={[0.76, DESK_Y, 0.05]}
            rotation={[0, -0.5, 0]}
            scale={0.92}
          />
          <InvestLedgerPad accent={props.accent} />
        </>
      ) : (
        <>
          <AudioDac
            position={[0.56, DESK_Y + 0.024, -0.22]}
            rotation={[0, -0.22, 0]}
            scale={0.88}
            ledColor={props.accent}
          />
          <SmartphoneDock accent={props.accent} />
        </>
      )}
    </>
  );
}

export function BusinessStation(props: {
  business: Business;
  index: number;
  selected: boolean;
  tier: PerformanceTier;
  onSelect: () => void;
}) {
  const { business, index, selected, tier, onSelect } = props;
  const [hovered, setHovered] = useState(false);

  const accent = ACCENT_HEX[business.accent];
  const isLeft = index % 2 === 0;
  const active = selected || hovered;

  const woodTexture = useMemo(() => createDeskWoodTexture(), []);
  const screens = useMemo(
    () =>
      createBusinessScreens(business.id, business.name, business.role, accent),
    [business.id, business.name, business.role, accent],
  );

  useEffect(() => {
    return () => {
      woodTexture.dispose();
      screens.dispose();
    };
  }, [woodTexture, screens]);

  useEffect(() => {
    if (!hovered) return;
    document.body.style.cursor = 'pointer';
    return () => {
      document.body.style.cursor = '';
    };
  }, [hovered]);

  const handlePointerDown = (event: ThreeEvent<PointerEvent>) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    onSelect();
  };

  const handleOver = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    setHovered(true);
  };

  const mainX = isLeft ? 0.12 : -0.12;
  const sideX = isLeft ? -0.68 : 0.68;
  const sideRotY = isLeft ? 0.34 : -0.34;

  return (
    <group
      position={[business.station.x, 0, business.station.z]}
      rotation={[0, business.station.rotationY, 0]}
      onPointerDown={handlePointerDown}
      onPointerOver={handleOver}
      onPointerOut={() => setHovered(false)}
    >
      <FloorSelectionHalo
        accent={accent}
        selected={selected}
        hovered={hovered}
      />
      <DeskFrame woodTexture={woodTexture} accent={accent} active={active} />
      <StationMonitors
        mainX={mainX}
        sideX={sideX}
        sideRotY={sideRotY}
        accent={accent}
        selected={selected}
        hovered={hovered}
        mainMap={screens.main}
        sideMap={screens.side}
      />
      <StationPeripherals
        isLeft={isLeft}
        mainX={mainX}
        accent={accent}
        active={active}
        tier={tier}
      />
      {tier === 'full' ? (
        <pointLight
          position={[mainX, DESK_Y + 0.65, 0.22]}
          color={accent}
          intensity={poolLightIntensity(selected, hovered)}
          distance={3.6}
          decay={2}
        />
      ) : null}
    </group>
  );
}
