/**
 * 依赖输入：业务配色标识 accent，用于区分不同工位的玩具电脑外壳与屏幕画面。
 * 目标输出：圆润塑料感玩具显示器、彩色键盘、鼠标与马克杯组合组件。
 * 任务边界：弥补 KayKit 家具包缺少电脑的问题，全部使用基础圆角几何体拼装。
 */
import { RoundedBox } from '@react-three/drei';
import type { ToyAccent } from '#/lib/businesses.ts';

const SHELL_COLORS: Record<ToyAccent, string> = {
  yellow: '#facc15',
  blue: '#3b82f6',
  red: '#ef4444',
  green: '#22c55e',
};

function ScreenChart() {
  return (
    <group position={[0, 0, 0.032]}>
      <mesh position={[-0.14, -0.05, 0]}>
        <boxGeometry args={[0.06, 0.1, 0.01]} />
        <meshStandardMaterial
          color="#38bdf8"
          emissive="#38bdf8"
          emissiveIntensity={0.45}
        />
      </mesh>
      <mesh position={[-0.04, -0.01, 0]}>
        <boxGeometry args={[0.06, 0.18, 0.01]} />
        <meshStandardMaterial
          color="#facc15"
          emissive="#facc15"
          emissiveIntensity={0.45}
        />
      </mesh>
      <mesh position={[0.06, 0.03, 0]}>
        <boxGeometry args={[0.06, 0.25, 0.01]} />
        <meshStandardMaterial
          color="#22c55e"
          emissive="#22c55e"
          emissiveIntensity={0.45}
        />
      </mesh>
      <mesh position={[0.16, 0.06, 0]}>
        <boxGeometry args={[0.06, 0.31, 0.01]} />
        <meshStandardMaterial
          color="#ef4444"
          emissive="#ef4444"
          emissiveIntensity={0.45}
        />
      </mesh>
    </group>
  );
}

function ScreenAppLayout() {
  return (
    <group position={[0, 0, 0.032]}>
      <mesh position={[0, 0.08, 0]}>
        <boxGeometry args={[0.36, 0.12, 0.01]} />
        <meshStandardMaterial
          color="#60a5fa"
          emissive="#60a5fa"
          emissiveIntensity={0.5}
        />
      </mesh>
      <mesh position={[-0.1, -0.06, 0]}>
        <boxGeometry args={[0.15, 0.11, 0.01]} />
        <meshStandardMaterial
          color="#facc15"
          emissive="#facc15"
          emissiveIntensity={0.45}
        />
      </mesh>
      <mesh position={[0.1, -0.06, 0]}>
        <boxGeometry args={[0.15, 0.11, 0.01]} />
        <meshStandardMaterial
          color="#fb7185"
          emissive="#fb7185"
          emissiveIntensity={0.45}
        />
      </mesh>
    </group>
  );
}

export function ToyComputer(props: {
  accent: ToyAccent;
  monitorSide: 'left' | 'right';
}) {
  const shellColor = SHELL_COLORS[props.accent];
  const monitorX = props.monitorSide === 'left' ? -0.56 : 0.56;
  const monitorRotY = props.monitorSide === 'left' ? 0.58 : -0.58;
  const mugX = props.monitorSide === 'left' ? 0.46 : -0.46;

  return (
    <group position={[0, 0.64, 0]}>
      {/* Chunky rounded toy monitor placed slightly aside so character face stays visible */}
      <group position={[monitorX, 0, 0.14]} rotation={[0, monitorRotY, 0]}>
        {/* Stand base */}
        <RoundedBox
          args={[0.3, 0.04, 0.22]}
          radius={0.018}
          smoothness={3}
          position={[0, 0.02, 0]}
          castShadow
        >
          <meshPhysicalMaterial
            color="#fff8eb"
            roughness={0.25}
            clearcoat={0.6}
          />
        </RoundedBox>
        {/* Neck */}
        <mesh position={[0, 0.12, -0.02]} castShadow>
          <cylinderGeometry args={[0.04, 0.048, 0.18, 14]} />
          <meshPhysicalMaterial
            color="#fff8eb"
            roughness={0.25}
            clearcoat={0.6}
          />
        </mesh>
        {/* Outer colored toy shell */}
        <RoundedBox
          args={[0.62, 0.44, 0.09]}
          radius={0.04}
          smoothness={4}
          position={[0, 0.36, 0]}
          castShadow
          receiveShadow
        >
          <meshPhysicalMaterial
            color={shellColor}
            roughness={0.2}
            clearcoat={0.8}
            clearcoatRoughness={0.15}
          />
        </RoundedBox>
        {/* Inner glowing screen facing character (back side of screen faces camera slightly angled) */}
        <group position={[0, 0.36, -0.032]} rotation={[0, Math.PI, 0]}>
          <mesh>
            <planeGeometry args={[0.5, 0.33]} />
            <meshStandardMaterial color="#0f172a" roughness={0.25} />
          </mesh>
          {props.accent === 'yellow' ? <ScreenChart /> : <ScreenAppLayout />}
        </group>
        {/* Cute glossy sticker badge on back of monitor */}
        <mesh position={[0, 0.36, 0.048]}>
          <circleGeometry args={[0.065, 20]} />
          <meshStandardMaterial color="#ffffff" roughness={0.3} />
        </mesh>
      </group>

      {/* Chunky toy keyboard right in front of the character */}
      <group position={[0, 0.022, -0.05]}>
        <RoundedBox
          args={[0.54, 0.04, 0.2]}
          radius={0.016}
          smoothness={3}
          castShadow
          receiveShadow
        >
          <meshPhysicalMaterial
            color="#ffffff"
            roughness={0.24}
            clearcoat={0.65}
          />
        </RoundedBox>
        <mesh position={[-0.14, 0.025, 0]} castShadow>
          <boxGeometry args={[0.18, 0.015, 0.12]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.4} />
        </mesh>
        <mesh position={[0.08, 0.025, 0]} castShadow>
          <boxGeometry args={[0.18, 0.015, 0.12]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.4} />
        </mesh>
        <mesh position={[0.21, 0.026, -0.03]} castShadow>
          <boxGeometry args={[0.055, 0.018, 0.05]} />
          <meshStandardMaterial color={shellColor} roughness={0.25} />
        </mesh>
      </group>

      {/* Toy mouse */}
      <RoundedBox
        args={[0.085, 0.036, 0.12]}
        radius={0.018}
        smoothness={3}
        position={[-0.36, 0.018, -0.05]}
        castShadow
      >
        <meshPhysicalMaterial
          color={shellColor}
          roughness={0.2}
          clearcoat={0.75}
        />
      </RoundedBox>

      {/* Cozy ceramic mug */}
      <group position={[mugX, 0.07, -0.18]}>
        <mesh castShadow receiveShadow>
          <cylinderGeometry args={[0.06, 0.054, 0.14, 16]} />
          <meshPhysicalMaterial
            color="#ef4444"
            roughness={0.2}
            clearcoat={0.8}
          />
        </mesh>
        <mesh position={[0.06, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <torusGeometry args={[0.034, 0.012, 10, 16]} />
          <meshPhysicalMaterial
            color="#ef4444"
            roughness={0.2}
            clearcoat={0.8}
          />
        </mesh>
      </group>
    </group>
  );
}
