/**
 * 依赖输入：web/public/models/*.glb 与共享贴图 kaykit-furniture.png（KayKit Furniture Bits CC0）。
 * 目标输出：使用 GLTFLoader + 共享贴图的类型化家具组件，不触发 WASM 或 blob fetch。
 * 任务边界：仅封装家具模型渲染与玩具微光泽材质，不引用业务数据。
 */
import { useTexture } from '@react-three/drei';
import { type ThreeElements, useGraph, useLoader } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

type GroupProps = ThreeElements['group'];

function useSharedFurnitureMaterial(): THREE.MeshStandardMaterial {
  const map = useTexture('/models/kaykit-furniture.png');
  return useMemo(() => {
    map.flipY = false;
    map.colorSpace = THREE.SRGBColorSpace;
    map.needsUpdate = true;
    return new THREE.MeshStandardMaterial({
      map,
      roughness: 0.38,
      metalness: 0.03,
    });
  }, [map]);
}

function useSingleMesh(url: string, nodeName: string): THREE.BufferGeometry {
  const gltf = useLoader(GLTFLoader, url);
  const { nodes } = useGraph(gltf.scene);
  return (nodes[nodeName] as THREE.Mesh).geometry;
}

export function TableMedium(props: GroupProps) {
  const geometry = useSingleMesh('/models/table-medium.glb', 'table_medium');
  const material = useSharedFurnitureMaterial();
  return (
    <group {...props} dispose={null}>
      <mesh
        castShadow
        receiveShadow
        geometry={geometry}
        material={material}
        position={[0, 0.5, 0]}
      />
    </group>
  );
}

export function ChairA(props: GroupProps) {
  const geometry = useSingleMesh('/models/chair-a.glb', 'chair_A');
  const material = useSharedFurnitureMaterial();
  return (
    <group {...props} dispose={null}>
      <mesh
        castShadow
        receiveShadow
        geometry={geometry}
        material={material}
        position={[0, 0.629, -0.048]}
        scale={0.629}
      />
    </group>
  );
}

export function ChairB(props: GroupProps) {
  const geometry = useSingleMesh('/models/chair-b.glb', 'chair_B');
  const material = useSharedFurnitureMaterial();
  return (
    <group {...props} dispose={null}>
      <mesh
        castShadow
        receiveShadow
        geometry={geometry}
        material={material}
        position={[0, 0.629, -0.048]}
        scale={0.629}
      />
    </group>
  );
}

export function LampTable(props: GroupProps) {
  const geometry = useSingleMesh('/models/lamp-table.glb', 'lamp_table');
  const material = useSharedFurnitureMaterial();
  return (
    <group {...props} dispose={null}>
      <mesh
        castShadow
        receiveShadow
        geometry={geometry}
        material={material}
        position={[0, 0.509, 0]}
        scale={0.511}
      />
    </group>
  );
}

export function BookSet(props: GroupProps) {
  const geometry = useSingleMesh('/models/book-set.glb', 'book_set');
  const material = useSharedFurnitureMaterial();
  return (
    <group {...props} dispose={null}>
      <mesh
        castShadow
        receiveShadow
        geometry={geometry}
        material={material}
        position={[0, 0, 0.005]}
        scale={0.39}
      />
    </group>
  );
}

export function CactusMedium(props: GroupProps) {
  const geometry = useSingleMesh(
    '/models/cactus-medium.glb',
    'cactus_medium_A',
  );
  const material = useSharedFurnitureMaterial();
  return (
    <group {...props} dispose={null}>
      <mesh
        castShadow
        receiveShadow
        geometry={geometry}
        material={material}
        position={[0, 0.414, 0]}
        scale={0.44}
      />
    </group>
  );
}

export function RugStripes(props: GroupProps) {
  const geometry = useSingleMesh(
    '/models/rug-stripes.glb',
    'rug_rectangle_stripes_A',
  );
  const material = useSharedFurnitureMaterial();
  return (
    <group {...props} dispose={null}>
      <mesh
        receiveShadow
        geometry={geometry}
        material={material}
        position={[0, 0.05, 0]}
        scale={1.5}
      />
    </group>
  );
}

export function ShelfDecorated(props: GroupProps) {
  const geometry = useSingleMesh(
    '/models/shelf-decorated.glb',
    'shelf_B_small_decorated',
  );
  const material = useSharedFurnitureMaterial();
  return (
    <group {...props} dispose={null}>
      <mesh
        castShadow
        receiveShadow
        geometry={geometry}
        material={material}
        position={[0, 0.406, 0.286]}
        scale={0.506}
      />
    </group>
  );
}
