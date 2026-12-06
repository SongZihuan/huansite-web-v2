/**
 * 依赖输入：active 布尔值（由视口可见性与页面折叠进度决定）。
 * 目标输出：首页全屏 3D 玩具桌面 Canvas，含可弹跳且被鼠标推开的彩球池与暖木桌面世界。
 * 任务边界：仅通过 React.lazy 在客户端按需加载，不引用任何业务路由或文案。
 */
import { ContactShadows } from '@react-three/drei';
import { Canvas, type ThreeEvent, useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { createToyBalls, stepToyBalls } from './ball-physics.ts';
import { ToyDesktopWorld } from './toy-props.tsx';

const BALL_COUNT = 34;

function ToyBallpit() {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const balls = useMemo(() => createToyBalls(BALL_COUNT), []);
  const pointer = useRef({ x: 0, z: 0, active: false });
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tempColor = useMemo(() => new THREE.Color(), []);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    for (let i = 0; i < balls.length; i++) {
      const ball = balls[i];
      if (!ball) continue;
      tempColor.set(ball.color);
      mesh.setColorAt(i, tempColor);
      dummy.position.set(ball.x, ball.y, ball.z);
      dummy.scale.setScalar(ball.radius);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [balls, dummy, tempColor]);

  useFrame((state, delta) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    stepToyBalls(balls, delta, pointer.current, state.clock.elapsedTime);
    for (let i = 0; i < balls.length; i++) {
      const ball = balls[i];
      if (!ball) continue;
      dummy.position.set(ball.x, ball.y, ball.z);
      dummy.scale.setScalar(ball.radius);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  const handleMove = (event: ThreeEvent<PointerEvent>) => {
    pointer.current.x = event.point.x;
    pointer.current.z = event.point.z;
    pointer.current.active = true;
  };

  const handleOut = () => {
    pointer.current.active = false;
  };

  return (
    <group>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.02, 0.4]}
        onPointerMove={handleMove}
        onPointerOut={handleOut}
        visible={false}
      >
        <planeGeometry args={[14, 10]} />
        <meshBasicMaterial />
      </mesh>
      <instancedMesh
        ref={meshRef}
        args={[undefined, undefined, BALL_COUNT]}
        castShadow
        receiveShadow
        frustumCulled={false}
      >
        <sphereGeometry args={[1, 24, 18]} />
        <meshPhysicalMaterial
          roughness={0.16}
          metalness={0.02}
          clearcoat={0.85}
          clearcoatRoughness={0.14}
        />
      </instancedMesh>
    </group>
  );
}

function CameraDrift() {
  useFrame((state, delta) => {
    const compact = state.size.width < 640;
    const baseZ = compact ? 7.55 : 6.2;
    const baseY = compact ? 2.45 : 2.15;
    const targetX = state.pointer.x * 0.45;
    const targetY = baseY + state.pointer.y * 0.18;
    state.camera.position.x = THREE.MathUtils.damp(
      state.camera.position.x,
      targetX,
      3.5,
      delta,
    );
    state.camera.position.y = THREE.MathUtils.damp(
      state.camera.position.y,
      targetY,
      3.5,
      delta,
    );
    state.camera.position.z = THREE.MathUtils.damp(
      state.camera.position.z,
      baseZ,
      3.5,
      delta,
    );
    state.camera.lookAt(compact ? 0.15 : 0.2, 0.62, -0.35);
  });
  return null;
}

export default function HeroCanvas(props: { active: boolean }) {
  return (
    <Canvas
      shadows="percentage"
      dpr={[1, 2]}
      frameloop={props.active ? 'always' : 'never'}
      camera={{ position: [0, 2.15, 6.2], fov: 38, near: 0.1, far: 50 }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
    >
      <color attach="background" args={['#6bc4ff']} />
      <hemisphereLight args={['#eef9ff', '#e7b36b', 1.25]} />
      <directionalLight
        position={[5.5, 8.5, 5.5]}
        intensity={2.1}
        color="#fff6e0"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0005}
      >
        <orthographicCamera
          attach="shadow-camera"
          args={[-6.5, 6.5, 5.5, -4.5, 0.5, 22]}
        />
      </directionalLight>
      <directionalLight
        position={[-5, 4, 3]}
        intensity={0.65}
        color="#bae6fd"
      />
      <ToyDesktopWorld />
      <ToyBallpit />
      <ContactShadows
        position={[0, 0.006, 0]}
        opacity={0.34}
        scale={13}
        blur={2.2}
        far={3.5}
        frames={2}
        color="#7c4a12"
      />
      <CameraDrift />
    </Canvas>
  );
}
