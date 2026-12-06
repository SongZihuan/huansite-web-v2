/**
 * 依赖输入：无业务依赖，组合 KayKit 家具模型与玩具风房间几何。
 * 目标输出：天蓝白云墙壁、暖木地板、条纹地毯、装饰书架与盆栽仙人掌构成的阳光玩具办公室房间。
 * 任务边界：只负责静态房间场景布景，不包含交互工位或相机控制。
 */
import { RoundedBox } from '@react-three/drei';
import {
  CactusMedium,
  RugStripes,
  ShelfDecorated,
} from '#/components/models/index.ts';

type Vec3 = [number, number, number];

const WALL_CLOUDS: readonly { pos: Vec3; scale: number }[] = [
  { pos: [-3.9, 2.95, -2.52], scale: 0.8 },
  { pos: [-1.25, 3.35, -2.52], scale: 0.68 },
  { pos: [2.75, 3.1, -2.52], scale: 0.84 },
  { pos: [4.65, 2.35, -2.52], scale: 0.68 },
];

function WallCloud(props: { position: Vec3; scale: number }) {
  return (
    <group position={props.position} scale={props.scale}>
      <mesh>
        <sphereGeometry args={[0.38, 16, 12]} />
        <meshStandardMaterial color="#ffffff" roughness={0.65} />
      </mesh>
      <mesh position={[-0.32, -0.05, 0.02]}>
        <sphereGeometry args={[0.28, 14, 10]} />
        <meshStandardMaterial color="#ffffff" roughness={0.65} />
      </mesh>
      <mesh position={[0.34, -0.05, 0.02]}>
        <sphereGeometry args={[0.3, 14, 10]} />
        <meshStandardMaterial color="#ffffff" roughness={0.65} />
      </mesh>
    </group>
  );
}

function ToyWindow(props: { position: Vec3 }) {
  return (
    <group position={props.position}>
      <RoundedBox
        args={[1.68, 1.45, 0.14]}
        radius={0.05}
        smoothness={3}
        castShadow
      >
        <meshPhysicalMaterial color="#fff9ef" roughness={0.3} clearcoat={0.4} />
      </RoundedBox>
      <mesh position={[0, 0, 0.075]}>
        <planeGeometry args={[1.4, 1.18]} />
        <meshStandardMaterial
          color="#e0f7ff"
          emissive="#fef08a"
          emissiveIntensity={0.38}
          roughness={0.2}
        />
      </mesh>
      <mesh position={[0, 0, 0.09]}>
        <boxGeometry args={[1.44, 0.08, 0.05]} />
        <meshStandardMaterial color="#fff9ef" roughness={0.35} />
      </mesh>
      <mesh position={[0, 0, 0.09]}>
        <boxGeometry args={[0.08, 1.22, 0.05]} />
        <meshStandardMaterial color="#fff9ef" roughness={0.35} />
      </mesh>
    </group>
  );
}

function WallPoster(props: { position: Vec3 }) {
  return (
    <group position={props.position}>
      <RoundedBox
        args={[1.15, 0.9, 0.08]}
        radius={0.04}
        smoothness={3}
        castShadow
      >
        <meshPhysicalMaterial color="#fff8eb" roughness={0.3} clearcoat={0.4} />
      </RoundedBox>
      <mesh position={[0, 0, 0.045]}>
        <planeGeometry args={[0.95, 0.7]} />
        <meshStandardMaterial color="#fef08a" roughness={0.5} />
      </mesh>
      <mesh position={[-0.18, 0.05, 0.05]}>
        <circleGeometry args={[0.16, 20]} />
        <meshStandardMaterial color="#ef4444" roughness={0.4} />
      </mesh>
      <mesh position={[0.2, -0.06, 0.05]}>
        <planeGeometry args={[0.28, 0.28]} />
        <meshStandardMaterial color="#2563eb" roughness={0.4} />
      </mesh>
    </group>
  );
}

export function OfficeRoom() {
  return (
    <group>
      {/* Full-width warm honey hardwood floor */}
      <RoundedBox
        args={[15.5, 0.36, 7.6]}
        radius={0.12}
        smoothness={4}
        position={[0, -0.18, 0.4]}
        receiveShadow
      >
        <meshStandardMaterial
          color="#e8b468"
          roughness={0.48}
          metalness={0.02}
        />
      </RoundedBox>

      {/* Subtle plank stripes on floor */}
      {[-2.2, -1.2, -0.2, 0.8, 1.8, 2.8].map((z) => (
        <mesh
          key={z}
          position={[0, 0.002, z]}
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow
        >
          <planeGeometry args={[15.2, 0.024]} />
          <meshStandardMaterial color="#cf9244" roughness={0.6} />
        </mesh>
      ))}

      {/* Back sky-blue wall */}
      <RoundedBox
        args={[15.5, 5.2, 0.24]}
        radius={0.08}
        smoothness={3}
        position={[0, 2.4, -2.75]}
        receiveShadow
      >
        <meshStandardMaterial color="#6ec5ff" roughness={0.82} />
      </RoundedBox>

      {/* Left & right soft corner walls so 16:9 frame never leaks empty void */}
      <RoundedBox
        args={[0.24, 5.2, 7.6]}
        radius={0.08}
        smoothness={3}
        position={[-6.4, 2.4, 0.4]}
        receiveShadow
      >
        <meshStandardMaterial color="#83cfff" roughness={0.82} />
      </RoundedBox>
      <RoundedBox
        args={[0.24, 5.2, 7.6]}
        radius={0.08}
        smoothness={3}
        position={[6.4, 2.4, 0.4]}
        receiveShadow
      >
        <meshStandardMaterial color="#83cfff" roughness={0.82} />
      </RoundedBox>

      {/* Crisp cream baseboard trim */}
      <mesh position={[0, 0.24, -2.6]} receiveShadow>
        <boxGeometry args={[15.2, 0.48, 0.08]} />
        <meshStandardMaterial color="#fff9ef" roughness={0.5} />
      </mesh>

      {WALL_CLOUDS.map((cloud) => (
        <WallCloud
          key={`${cloud.pos[0]}-${cloud.pos[1]}`}
          position={cloud.pos}
          scale={cloud.scale}
        />
      ))}

      {/* Sunny window on back right & colorful framed toy poster on back left */}
      <ToyWindow position={[2.55, 2.25, -2.6]} />
      <WallPoster position={[-2.95, 2.42, -2.6]} />

      {/* KayKit wall shelf centered between workstations */}
      <ShelfDecorated position={[0, 1.62, -2.62]} scale={1.15} />

      {/* KayKit striped cozy rug under workstations */}
      <RugStripes position={[0, 0.004, -0.22]} scale={[2.15, 0.25, 1.55]} />

      {/* KayKit potted cactus on left corner */}
      <CactusMedium position={[-3.95, 0, -1.75]} scale={1.08} />

      {/* Playful toy blocks in right corner */}
      <group position={[3.85, 0, -1.65]}>
        <RoundedBox
          args={[0.52, 0.52, 0.52]}
          radius={0.06}
          smoothness={3}
          position={[0, 0.26, 0]}
          rotation={[0, 0.22, 0]}
          castShadow
          receiveShadow
        >
          <meshPhysicalMaterial
            color="#ef4444"
            roughness={0.2}
            clearcoat={0.75}
          />
        </RoundedBox>
        <RoundedBox
          args={[0.42, 0.42, 0.42]}
          radius={0.05}
          smoothness={3}
          position={[0.02, 0.72, 0.02]}
          rotation={[0, -0.35, 0]}
          castShadow
          receiveShadow
        >
          <meshPhysicalMaterial
            color="#facc15"
            roughness={0.2}
            clearcoat={0.75}
          />
        </RoundedBox>
      </group>
    </group>
  );
}
