/**
 * 依赖输入：单个 Business 数据、是否选中状态与点击选中回调。
 * 目标输出：完整工位组合（桌子、椅子、玩具电脑、台灯/书本、坐在工位上干活的小人与选中指示环）。
 * 任务边界：处理工位悬停指针样式与点击冒泡拦截，不直接修改全局路由。
 */
import { Float } from '@react-three/drei';
import type { ThreeEvent } from '@react-three/fiber';
import { useEffect, useState } from 'react';
import {
  BookSet,
  ChairA,
  ChairB,
  LampTable,
  TableMedium,
  ToyCharacter,
} from '#/components/models/index.ts';
import type { Business, ToyAccent } from '#/lib/businesses.ts';
import { ToyComputer } from './toy-computer.tsx';

const RING_COLORS: Record<ToyAccent, string> = {
  yellow: '#facc15',
  blue: '#2563eb',
  red: '#ef4444',
  green: '#22c55e',
};

function SelectionRing(props: {
  color: string;
  selected: boolean;
  hovered: boolean;
}) {
  const outer = props.selected ? 1.38 : 1.3;
  const emissive = props.selected ? 0.45 : props.hovered ? 0.3 : 0.1;
  const opacity = props.selected ? 0.9 : props.hovered ? 0.62 : 0.24;

  return (
    <mesh
      position={[0, 0.022, -0.18]}
      rotation={[-Math.PI / 2, 0, 0]}
      receiveShadow
    >
      <ringGeometry args={[1.18, outer, 40]} />
      <meshStandardMaterial
        color={props.color}
        emissive={props.color}
        emissiveIntensity={emissive}
        transparent
        opacity={opacity}
      />
    </mesh>
  );
}

function SelectionMarker(props: { color: string }) {
  return (
    <Float speed={4} floatIntensity={0.2} rotationIntensity={0.5}>
      <mesh position={[0, 2.08, -0.58]} rotation={[Math.PI, 0, 0]} castShadow>
        <coneGeometry args={[0.12, 0.22, 6]} />
        <meshPhysicalMaterial
          color={props.color}
          roughness={0.18}
          clearcoat={0.85}
        />
      </mesh>
    </Float>
  );
}

function DeskAccessory(props: { isLeft: boolean }) {
  if (props.isLeft) {
    return <LampTable position={[0.68, 0.64, 0.2]} scale={0.44} />;
  }
  return (
    <BookSet
      position={[-0.66, 0.77, 0.22]}
      rotation={[0, 0.35, 0]}
      scale={0.52}
    />
  );
}

export function Workstation(props: {
  business: Business;
  index: number;
  selected: boolean;
  onSelect: () => void;
}) {
  const { business, index, selected, onSelect } = props;
  const [hovered, setHovered] = useState(false);

  useEffect(() => {
    if (!hovered) return;
    document.body.style.cursor = 'pointer';
    return () => {
      document.body.style.cursor = 'auto';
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

  const ringColor = RING_COLORS[business.accent];
  const isLeft = index % 2 === 0;

  return (
    <group
      position={[business.station.x, 0, business.station.z]}
      rotation={[0, business.station.rotationY, 0]}
      onPointerDown={handlePointerDown}
      onPointerOver={handleOver}
      onPointerOut={() => setHovered(false)}
    >
      <SelectionRing color={ringColor} selected={selected} hovered={hovered} />
      <TableMedium scale={[0.92, 0.64, 0.54]} />
      <ToyComputer
        accent={business.accent}
        monitorSide={isLeft ? 'left' : 'right'}
      />
      <DeskAccessory isLeft={isLeft} />
      {isLeft ? (
        <ChairA position={[0, 0, -0.74]} scale={0.85} />
      ) : (
        <ChairB position={[0, 0, -0.74]} scale={0.85} />
      )}
      <ToyCharacter
        kind={business.character}
        selected={selected}
        hovered={hovered}
        position={[0, 0.48, -0.58]}
        scale={1.48}
      />
      {selected ? <SelectionMarker color={ringColor} /> : null}
    </group>
  );
}
