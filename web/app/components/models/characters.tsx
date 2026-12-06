/**
 * 依赖输入：web/public/models/character-*.glb 与共享贴图 kenney-colormap.png（Kenney CC0）。
 * 目标输出：自带 sit/idle/interact-right/emote-yes 动画的独立骨骼角色组件。
 * 任务边界：直接用 GLTFLoader 与 SkeletonUtils.clone，不触发 WASM 或 blob fetch。
 */
import { useAnimations, useTexture } from '@react-three/drei';
import { type ThreeElements, useGraph, useLoader } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import type { CharacterKind } from '#/lib/businesses.ts';

type ActionName = 'idle' | 'sit' | 'emote-yes' | 'interact-right';

type CharacterGraph = {
  nodes: {
    'body-mesh': THREE.SkinnedMesh;
    'head-mesh': THREE.SkinnedMesh;
    root: THREE.Bone;
  };
};

type CharacterProps = ThreeElements['group'] & {
  kind: CharacterKind;
  selected: boolean;
  hovered: boolean;
};

const MODEL_PATHS: Record<CharacterKind, string> = {
  worker: '/models/character-worker.glb',
  robot: '/models/character-robot.glb',
};

const ACTION_NAMES: readonly ActionName[] = [
  'sit',
  'interact-right',
  'emote-yes',
  'idle',
];

function pickAccentAction(selected: boolean, hovered: boolean): ActionName {
  if (selected) return 'emote-yes';
  if (hovered) return 'idle';
  return 'interact-right';
}

function playSeatedActions(
  actions: Record<string, THREE.AnimationAction | null>,
  selected: boolean,
  hovered: boolean,
): () => void {
  for (const name of ACTION_NAMES) {
    actions[name]?.stop();
  }
  const sit = actions.sit;
  if (sit) sit.reset().setEffectiveWeight(1).play();

  const accent = actions[pickAccentAction(selected, hovered)];
  if (accent) {
    accent.reset();
    accent.timeScale = selected ? 1.05 : 0.72;
    accent.setEffectiveWeight(selected ? 0.85 : 0.55);
    accent.fadeIn(0.25).play();
  }

  return () => {
    for (const name of ACTION_NAMES) {
      actions[name]?.fadeOut(0.2);
    }
  };
}

export function ToyCharacter(props: CharacterProps) {
  const { kind, selected, hovered, ...groupProps } = props;
  const group = useRef<THREE.Group>(null);
  const gltf = useLoader(GLTFLoader, MODEL_PATHS[kind]);
  const colormap = useTexture('/models/kenney-colormap.png');
  const clone = useMemo(() => SkeletonUtils.clone(gltf.scene), [gltf.scene]);
  const { nodes } = useGraph(clone) as unknown as CharacterGraph;
  const { actions } = useAnimations(gltf.animations, group);

  const toyMaterial = useMemo(() => {
    colormap.flipY = false;
    colormap.colorSpace = THREE.SRGBColorSpace;
    colormap.needsUpdate = true;
    return new THREE.MeshStandardMaterial({
      map: colormap,
      roughness: 0.3,
      metalness: 0.05,
    });
  }, [colormap]);

  useEffect(
    () => playSeatedActions(actions, selected, hovered),
    [actions, selected, hovered],
  );

  return (
    <group ref={group} {...groupProps} dispose={null}>
      <group name={`character-${kind}`}>
        <primitive object={nodes.root} />
        <skinnedMesh
          name="body-mesh"
          castShadow
          receiveShadow
          frustumCulled={false}
          geometry={nodes['body-mesh'].geometry}
          material={toyMaterial}
          skeleton={nodes['body-mesh'].skeleton}
        />
        <skinnedMesh
          name="head-mesh"
          castShadow
          receiveShadow
          frustumCulled={false}
          geometry={nodes['head-mesh'].geometry}
          material={toyMaterial}
          skeleton={nodes['head-mesh'].skeleton}
        />
      </group>
    </group>
  );
}
