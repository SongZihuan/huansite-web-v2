/**
 * 依赖输入：无外部业务依赖，使用 Three.js 与 drei 几何原语。
 * 目标输出：天蓝白云墙面、暖木桌面、饱和色塑料积木、彩虹套圈与玩具道具组件。
 * 任务边界：只渲染首页玩具桌面场景里的静态与轻微浮动玩具道具。
 */
import { Float, RoundedBox } from '@react-three/drei';

type Vec3 = [number, number, number];

const CLOUDS: readonly { pos: Vec3; scale: number }[] = [
  { pos: [-4.4, 3.1, -3.5], scale: 1.05 },
  { pos: [-1.1, 3.55, -3.8], scale: 0.85 },
  { pos: [2.2, 3.15, -3.5], scale: 1.15 },
  { pos: [4.9, 2.55, -3.7], scale: 0.9 },
  { pos: [-5.4, 1.85, -3.9], scale: 0.8 },
  { pos: [0.4, 2.1, -3.9], scale: 0.72 },
];

const RING_COLORS = ['#ef4444', '#fb923c', '#facc15', '#22c55e', '#2563eb'];

function FluffyCloud(props: { position: Vec3; scale?: number }) {
  return (
    <group position={props.position} scale={props.scale ?? 1}>
      <mesh position={[0, 0, 0]}>
        <sphereGeometry args={[0.42, 20, 16]} />
        <meshStandardMaterial color="#ffffff" roughness={0.65} />
      </mesh>
      <mesh position={[-0.36, -0.06, 0.02]}>
        <sphereGeometry args={[0.31, 18, 14]} />
        <meshStandardMaterial color="#ffffff" roughness={0.65} />
      </mesh>
      <mesh position={[0.38, -0.05, 0.02]}>
        <sphereGeometry args={[0.33, 18, 14]} />
        <meshStandardMaterial color="#ffffff" roughness={0.65} />
      </mesh>
      <mesh position={[0.14, 0.16, -0.02]}>
        <sphereGeometry args={[0.28, 18, 14]} />
        <meshStandardMaterial color="#ffffff" roughness={0.65} />
      </mesh>
    </group>
  );
}

function ToyBrick(props: {
  position: Vec3;
  rotation?: Vec3;
  size: Vec3;
  color: string;
  studs?: number;
}) {
  const [w, h, d] = props.size;
  const studCount = props.studs ?? 2;
  const offsets =
    studCount === 2 ? [-w * 0.24, w * 0.24] : studCount === 1 ? [0] : [];

  return (
    <group position={props.position} rotation={props.rotation}>
      <RoundedBox
        args={[w, h, d]}
        radius={0.07}
        smoothness={4}
        castShadow
        receiveShadow
      >
        <meshPhysicalMaterial
          color={props.color}
          roughness={0.2}
          clearcoat={0.7}
          clearcoatRoughness={0.18}
        />
      </RoundedBox>
      {offsets.map((ox) => (
        <mesh key={ox} position={[ox, h * 0.5 + 0.045, 0]} castShadow>
          <cylinderGeometry args={[0.11, 0.11, 0.09, 16]} />
          <meshPhysicalMaterial
            color={props.color}
            roughness={0.2}
            clearcoat={0.7}
            clearcoatRoughness={0.18}
          />
        </mesh>
      ))}
    </group>
  );
}

function RingStacker(props: { position: Vec3 }) {
  return (
    <group position={props.position}>
      <mesh position={[0, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.58, 24]} />
        <meshBasicMaterial color="#7c4a12" transparent opacity={0.18} />
      </mesh>
      <mesh position={[0, 0.07, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.46, 0.52, 0.14, 24]} />
        <meshStandardMaterial color="#e8b878" roughness={0.45} />
      </mesh>
      <mesh position={[0, 0.58, 0]} castShadow>
        <cylinderGeometry args={[0.09, 0.11, 1.05, 16]} />
        <meshStandardMaterial color="#e8b878" roughness={0.45} />
      </mesh>
      {RING_COLORS.map((color, idx) => {
        const major = 0.36 - idx * 0.042;
        const tube = 0.095 - idx * 0.006;
        return (
          <mesh
            key={color}
            position={[0, 0.22 + idx * 0.165, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            castShadow
            receiveShadow
          >
            <torusGeometry args={[major, tube, 16, 28]} />
            <meshPhysicalMaterial
              color={color}
              roughness={0.18}
              clearcoat={0.85}
              clearcoatRoughness={0.14}
            />
          </mesh>
        );
      })}
      <mesh position={[0, 1.12, 0]} castShadow>
        <sphereGeometry args={[0.14, 20, 16]} />
        <meshPhysicalMaterial
          color="#facc15"
          roughness={0.16}
          clearcoat={0.85}
          clearcoatRoughness={0.12}
        />
      </mesh>
    </group>
  );
}

function ToyPencilCup(props: { position: Vec3 }) {
  return (
    <group position={props.position}>
      <mesh position={[0, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.38, 20]} />
        <meshBasicMaterial color="#7c4a12" transparent opacity={0.18} />
      </mesh>
      <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.34, 0.29, 0.84, 24]} />
        <meshPhysicalMaterial
          color="#38bdf8"
          roughness={0.22}
          clearcoat={0.65}
          clearcoatRoughness={0.2}
        />
      </mesh>
      <mesh position={[0, 0.84, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.32, 0.035, 12, 24]} />
        <meshPhysicalMaterial color="#ffffff" roughness={0.2} clearcoat={0.6} />
      </mesh>
      <group position={[-0.08, 0.86, 0.04]} rotation={[0.14, 0.2, 0.24]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.055, 0.055, 0.95, 12]} />
          <meshPhysicalMaterial
            color="#facc15"
            roughness={0.22}
            clearcoat={0.5}
          />
        </mesh>
        <mesh position={[0, 0.56, 0]} castShadow>
          <coneGeometry args={[0.055, 0.18, 12]} />
          <meshStandardMaterial color="#f5d0a9" roughness={0.55} />
        </mesh>
        <mesh position={[0, 0.63, 0]}>
          <coneGeometry args={[0.022, 0.06, 10]} />
          <meshStandardMaterial color="#1e293b" roughness={0.4} />
        </mesh>
      </group>
      <group position={[0.1, 0.82, -0.04]} rotation={[-0.12, 0, -0.22]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.052, 0.052, 0.88, 12]} />
          <meshPhysicalMaterial
            color="#ef4444"
            roughness={0.22}
            clearcoat={0.5}
          />
        </mesh>
        <mesh position={[0, 0.47, 0]}>
          <sphereGeometry args={[0.055, 12, 10]} />
          <meshStandardMaterial color="#f9a8d4" roughness={0.5} />
        </mesh>
      </group>
    </group>
  );
}

function ToyStarSpinner(props: { position: Vec3 }) {
  return (
    <Float speed={2.2} rotationIntensity={0.4} floatIntensity={0.35}>
      <group position={props.position}>
        <mesh castShadow>
          <octahedronGeometry args={[0.32, 0]} />
          <meshPhysicalMaterial
            color="#facc15"
            roughness={0.16}
            clearcoat={0.9}
            clearcoatRoughness={0.12}
          />
        </mesh>
        <mesh rotation={[Math.PI / 4, Math.PI / 4, 0]} castShadow>
          <torusGeometry args={[0.42, 0.045, 12, 24]} />
          <meshPhysicalMaterial
            color="#ef4444"
            roughness={0.2}
            clearcoat={0.8}
          />
        </mesh>
      </group>
    </Float>
  );
}

export function ToyDesktopWorld() {
  return (
    <group>
      {/* Sky-blue cloudy wallpaper wall */}
      <mesh position={[0, 2.8, -4.4]} receiveShadow>
        <planeGeometry args={[28, 14]} />
        <meshStandardMaterial color="#67c2ff" roughness={0.88} />
      </mesh>
      {/* Crisp white wainscoting baseboard */}
      <mesh position={[0, 0.16, -4.32]} receiveShadow>
        <boxGeometry args={[28, 0.72, 0.14]} />
        <meshStandardMaterial color="#fff9ef" roughness={0.55} />
      </mesh>

      {CLOUDS.map((cloud) => (
        <FluffyCloud
          key={`${cloud.pos[0]}-${cloud.pos[1]}`}
          position={cloud.pos}
          scale={cloud.scale}
        />
      ))}

      {/* Warm honey oak desk surface */}
      <RoundedBox
        args={[16, 0.65, 9]}
        radius={0.16}
        smoothness={4}
        position={[0, -0.325, 0.4]}
        receiveShadow
      >
        <meshStandardMaterial
          color="#eab264"
          roughness={0.44}
          metalness={0.02}
        />
      </RoundedBox>
      {/* Subtle warm wood plank lines */}
      {[-2.4, -1.2, 0, 1.2, 2.4].map((z) => (
        <mesh
          key={z}
          position={[0, 0.002, z]}
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow
        >
          <planeGeometry args={[15.6, 0.026]} />
          <meshStandardMaterial color="#d08f41" roughness={0.58} />
        </mesh>
      ))}
      {/* Subtle warm desk front trim */}
      <mesh position={[0, -0.42, 4.86]}>
        <boxGeometry args={[15.8, 0.24, 0.12]} />
        <meshStandardMaterial color="#c9863a" roughness={0.5} />
      </mesh>

      {/* Stacked chunky toy bricks on right side */}
      <ToyBrick
        position={[2.45, 0.28, -0.65]}
        rotation={[0, -0.25, 0]}
        size={[1.05, 0.56, 0.62]}
        color="#2563eb"
        studs={2}
      />
      <ToyBrick
        position={[2.32, 0.84, -0.62]}
        rotation={[0, 0.18, 0]}
        size={[0.82, 0.52, 0.58]}
        color="#facc15"
        studs={2}
      />
      <ToyBrick
        position={[2.4, 1.34, -0.58]}
        rotation={[0, -0.1, 0]}
        size={[0.56, 0.48, 0.52]}
        color="#ef4444"
        studs={1}
      />
      <ToyBrick
        position={[1.38, 0.24, -1.15]}
        rotation={[0, 0.42, 0]}
        size={[0.88, 0.48, 0.56]}
        color="#22c55e"
        studs={2}
      />

      {/* Left-side accent toy blocks peeking under the hero card */}
      <ToyBrick
        position={[-3.35, 0.26, -0.85]}
        rotation={[0, 0.35, 0]}
        size={[0.92, 0.52, 0.58]}
        color="#ef4444"
        studs={2}
      />
      <ToyBrick
        position={[-3.25, 0.76, -0.82]}
        rotation={[0, -0.22, 0]}
        size={[0.58, 0.48, 0.54]}
        color="#38bdf8"
        studs={1}
      />

      {/* Classic rainbow ring stacker */}
      <RingStacker position={[0.42, 0, -1.52]} />

      {/* Chunky pencil cup in back right */}
      <ToyPencilCup position={[3.65, 0, -1.55]} />

      {/* Floating playful toy star */}
      <ToyStarSpinner position={[1.45, 1.95, -0.95]} />
    </group>
  );
}
