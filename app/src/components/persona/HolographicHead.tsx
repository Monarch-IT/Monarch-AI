import { useRef, useMemo, useEffect, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';

interface HolographicHeadProps {
    isActive: boolean;
    isSpeaking?: boolean;
}

export const HolographicHead = ({ isActive, isSpeaking = false }: HolographicHeadProps) => {
    // Lee Perry Smith is a high-quality free head model from three.js examples
    const { nodes } = useGLTF('https://raw.githubusercontent.com/mrdoob/three.js/master/examples/models/gltf/LeePerrySmith/LeePerrySmith.glb') as any;
    const mesh = nodes.LeePerrySmith;

    const pointsRef = useRef<THREE.Points>(null!);
    const [opacity, setOpacity] = useState(0);

    // Sample vertices from the mesh to use as particle targets
    const targetPositions = useMemo(() => {
        if (!mesh) return new Float32Array(0);
        const geometry = mesh.geometry;
        const positions = geometry.attributes.position.array as Float32Array;

        // We only need about 2000-4000 points...
        const step = Math.max(1, Math.floor(positions.length / (3 * 2000)));
        const sampled = [];
        for (let i = 0; i < positions.length / 3; i += step) {
            sampled.push(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]);
        }
        return new Float32Array(sampled);
    }, [mesh]);

    const initialPositions = useMemo(() => {
        const pos = new Float32Array(targetPositions.length);
        for (let i = 0; i < pos.length; i++) {
            pos[i] = (Math.random() - 0.5) * 10;
        }
        return pos;
    }, [targetPositions]);

    useEffect(() => {
        if (isActive) {
            const interval = setInterval(() => {
                setOpacity(prev => Math.min(0.9, prev + 0.05));
            }, 50);
            return () => clearInterval(interval);
        } else {
            const interval = setInterval(() => {
                setOpacity(prev => Math.max(0, prev - 0.05));
            }, 50);
            return () => clearInterval(interval);
        }
    }, [isActive]);

    useFrame((state) => {
        if (!pointsRef.current || !isActive) return;

        const time = state.clock.getElapsedTime();
        const positions = pointsRef.current.geometry.attributes.position.array as Float32Array;

        for (let i = 0; i < positions.length; i += 3) {
            let tx = targetPositions[i];
            let ty = targetPositions[i + 1];
            let tz = targetPositions[i + 2];

            // Mouth animation
            const isMouth = ty < -0.2 && ty > -0.6 && tz > 0.4 && Math.abs(tx) < 0.3;
            if (isMouth && isSpeaking) {
                ty -= Math.abs(Math.sin(time * 10)) * 0.1;
                tz += Math.sin(time * 5) * 0.02;
            }

            // Eye animation
            const isEye = ty > 0.15 && ty < 0.45 && tz > 0.4 && Math.abs(tx) > 0.2;
            if (isEye) {
                tx += Math.sin(time * 2) * 0.01;
            }

            const jitter = Math.sin(time * 2 + i) * 0.01;
            positions[i] = THREE.MathUtils.lerp(positions[i], tx, 0.05) + jitter;
            positions[i + 1] = THREE.MathUtils.lerp(positions[i + 1], ty, 0.05) + jitter;
            positions[i + 2] = THREE.MathUtils.lerp(positions[i + 2], tz, 0.05) + jitter;
        }
        pointsRef.current.geometry.attributes.position.needsUpdate = true;
        pointsRef.current.rotation.y = Math.sin(time * 0.5) * 0.2;
    });

    if (!isActive && opacity === 0) return null;

    return (
        <group scale={[6, 6, 6]} position={[0, -1, 0]}>
            <points ref={pointsRef}>
                <bufferGeometry>
                    <bufferAttribute
                        attach="attributes-position"
                        count={initialPositions.length / 3}
                        array={initialPositions}
                        itemSize={3}
                        args={[initialPositions, 3]}
                    />
                </bufferGeometry>
                <pointsMaterial
                    size={0.02}
                    color="#4dabf7"
                    transparent
                    opacity={opacity}
                    sizeAttenuation={true}
                    blending={THREE.AdditiveBlending}
                    depthWrite={false}
                />
            </points>
        </group>
    );
};
