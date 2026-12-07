/**
 * 依赖输入：无业务依赖，复用 studio-scene 的声学木格栅与夜城窗景。
 * 目标输出：与首页同一世界观的深夜双工位建筑工作室（深色石板地、全景金属夜窗、声学木格栅、中央暗色硬件机柜）。
 * 任务边界：只负责静态建筑房间布景，不包含交互工位或相机控制。
 */
import { useEffect, useMemo } from 'react';
import {
  AcousticSlats,
  NightCityBackdrop,
} from '#/components/studio-scene/index.ts';
import { createSlateFloorTexture } from './office-textures.ts';

function CenterHardwareCredenza() {
  return (
    <group position={[0, 0, -1.16]}>
      {/* Matte anodized steel credenza cabinet */}
      <mesh position={[0, 0.36, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.76, 0.72, 0.44]} />
        <meshStandardMaterial
          color="#101520"
          metalness={0.76}
          roughness={0.34}
        />
      </mesh>
      {/* Smoked glass front bay */}
      <mesh position={[0, 0.36, 0.224]}>
        <planeGeometry args={[0.66, 0.58]} />
        <meshPhysicalMaterial
          color="#0a1322"
          roughness={0.12}
          metalness={0.2}
          clearcoat={0.7}
        />
      </mesh>
      {/* Server / storage rack blades with subtle status LEDs */}
      {[0.52, 0.36, 0.2].map((y, idx) => (
        <group key={y} position={[0, y, 0.228]}>
          <mesh>
            <boxGeometry args={[0.58, 0.08, 0.012]} />
            <meshStandardMaterial
              color="#192232"
              metalness={0.85}
              roughness={0.28}
            />
          </mesh>
          <mesh position={[-0.24, 0, 0.008]}>
            <boxGeometry args={[0.022, 0.008, 0.006]} />
            <meshBasicMaterial
              color={idx === 0 ? '#34d399' : idx === 1 ? '#38bdf8' : '#f59e0b'}
            />
          </mesh>
          <mesh position={[0.08, 0, 0.008]}>
            <boxGeometry args={[0.32, 0.006, 0.004]} />
            <meshStandardMaterial
              color="#0b111c"
              metalness={0.7}
              roughness={0.4}
            />
          </mesh>
        </group>
      ))}
      {/* Brushed top shelf plate */}
      <mesh position={[0, 0.73, 0]} receiveShadow>
        <boxGeometry args={[0.8, 0.02, 0.48]} />
        <meshStandardMaterial
          color="#1c2432"
          metalness={0.82}
          roughness={0.26}
        />
      </mesh>
      {/* Stacked dark technical books on top */}
      <mesh position={[-0.12, 0.76, 0.02]} rotation={[0, 0.14, 0]} castShadow>
        <boxGeometry args={[0.24, 0.036, 0.18]} />
        <meshStandardMaterial color="#1c2330" roughness={0.75} />
      </mesh>
      <mesh position={[-0.11, 0.794, 0.01]} rotation={[0, -0.08, 0]} castShadow>
        <boxGeometry args={[0.22, 0.03, 0.17]} />
        <meshStandardMaterial color="#273042" roughness={0.72} />
      </mesh>
      {/* Minimal matte monolith desk clock / hub */}
      <mesh position={[0.19, 0.8, -0.03]} castShadow>
        <boxGeometry args={[0.16, 0.12, 0.07]} />
        <meshStandardMaterial
          color="#151b26"
          metalness={0.82}
          roughness={0.26}
        />
      </mesh>
      <mesh position={[0.19, 0.8, 0.008]}>
        <planeGeometry args={[0.12, 0.06]} />
        <meshBasicMaterial color="#38bdf8" transparent opacity={0.35} />
      </mesh>
    </group>
  );
}

export function OfficeRoom() {
  const floorTexture = useMemo(() => createSlateFloorTexture(), []);

  useEffect(() => () => floorTexture.dispose(), [floorTexture]);

  return (
    <group>
      {/* Matte dark basalt slate floor */}
      <mesh
        position={[0, 0, 0.6]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[18, 10]} />
        <meshStandardMaterial
          map={floorTexture}
          roughness={0.56}
          metalness={0.26}
        />
      </mesh>

      {/* Subtle brushed-metal floor bay framing strip */}
      <mesh position={[0, 0.004, 0.72]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[7.4, 0.028]} />
        <meshStandardMaterial
          color="#243044"
          metalness={0.85}
          roughness={0.3}
        />
      </mesh>

      {/* Back architectural obsidian walls framing panoramic night window */}
      <mesh position={[-4.85, 1.9, -1.78]} receiveShadow>
        <boxGeometry args={[3.5, 4.4, 0.12]} />
        <meshStandardMaterial color="#090e18" roughness={0.86} />
      </mesh>
      <mesh position={[4.85, 1.9, -1.78]} receiveShadow>
        <boxGeometry args={[3.5, 4.4, 0.12]} />
        <meshStandardMaterial color="#090e18" roughness={0.86} />
      </mesh>
      <mesh position={[0, 0.28, -1.78]} receiveShadow>
        <boxGeometry args={[6.4, 0.68, 0.12]} />
        <meshStandardMaterial color="#080d16" roughness={0.86} />
      </mesh>
      <mesh position={[0, 3.45, -1.78]}>
        <boxGeometry args={[6.4, 1.25, 0.12]} />
        <meshStandardMaterial color="#080d16" roughness={0.86} />
      </mesh>

      {/* Side return walls so wide/narrow frames stay architecturally enclosed */}
      <mesh position={[-6.4, 1.9, 0.8]}>
        <boxGeometry args={[0.16, 4.4, 6.2]} />
        <meshStandardMaterial color="#080c15" roughness={0.88} />
      </mesh>
      <mesh position={[6.4, 1.9, 0.8]}>
        <boxGeometry args={[0.16, 4.4, 6.2]} />
        <meshStandardMaterial color="#080c15" roughness={0.88} />
      </mesh>

      {/* Anodized steel baseboard & window sill */}
      <mesh position={[0, 0.63, -1.72]}>
        <boxGeometry args={[6.3, 0.04, 0.16]} />
        <meshStandardMaterial
          color="#1b2332"
          metalness={0.8}
          roughness={0.32}
        />
      </mesh>

      {/* Panoramic window mullions */}
      {[-2.05, 0, 2.05].map((x) => (
        <mesh key={x} position={[x, 1.74, -1.74]}>
          <boxGeometry args={[0.055, 2.24, 0.08]} />
          <meshStandardMaterial
            color="#192130"
            metalness={0.78}
            roughness={0.35}
          />
        </mesh>
      ))}
      <mesh position={[0, 2.1, -1.74]}>
        <boxGeometry args={[6.25, 0.045, 0.08]} />
        <meshStandardMaterial
          color="#192130"
          metalness={0.78}
          roughness={0.35}
        />
      </mesh>

      {/* Tinted panoramic studio glass sheen */}
      <mesh position={[0, 1.74, -1.8]}>
        <planeGeometry args={[6.2, 2.2]} />
        <meshPhysicalMaterial
          color="#122138"
          transparent
          opacity={0.2}
          roughness={0.08}
          metalness={0.12}
        />
      </mesh>

      {/* Flank acoustic timber slats (reused from studio-scene) */}
      <AcousticSlats
        startX={-4.65}
        y={1.5}
        z={-1.7}
        count={14}
        spacing={0.11}
        height={3.2}
      />
      <AcousticSlats
        startX={3.2}
        y={1.5}
        z={-1.7}
        count={14}
        spacing={0.11}
        height={3.2}
      />

      {/* Subtle architectural cove wash strips framing the window */}
      <mesh position={[-3.12, 1.74, -1.7]}>
        <boxGeometry args={[0.018, 2.2, 0.014]} />
        <meshBasicMaterial color="#f59e0b" transparent opacity={0.55} />
      </mesh>
      <mesh position={[3.12, 1.74, -1.7]}>
        <boxGeometry args={[0.018, 2.2, 0.014]} />
        <meshBasicMaterial color="#38bdf8" transparent opacity={0.55} />
      </mesh>

      {/* Midnight skyline outside the panoramic studio window (reused from studio-scene) */}
      <NightCityBackdrop
        position={[0, 0.5, -0.5]}
        spreadX={12.5}
        skyWidth={16}
        skyHeight={7.5}
      />

      <CenterHardwareCredenza />
    </group>
  );
}
