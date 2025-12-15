import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { MeshDistortMaterial, Sphere } from '@react-three/drei';
import * as THREE from 'three';

interface MicButton3DProps {
    isListening: boolean;
    isActive: boolean; // True when wake word detected or user interacting
    onClick: () => void;
}

export const MicButton3D = ({ isListening, isActive, onClick }: MicButton3DProps) => {
    const groupRef = useRef<THREE.Group>(null!);

    // Animation constants
    // User said: "Split if not used" -> "Merge if used"
    // User said: "Split if not used" -> "Merge if used"

    // Let's model "Split" as two spheres moving apart
    const leftRef = useRef<THREE.Mesh>(null!);
    const rightRef = useRef<THREE.Mesh>(null!);

    useFrame((state) => {
        const t = state.clock.elapsedTime;

        // Rotation logic
        if (groupRef.current) {
            groupRef.current.rotation.y = t * 0.5;
            groupRef.current.rotation.z = Math.sin(t * 0.5) * 0.1;
        }

        // "Split" Logic
        const splitDistance = isActive ? 0 : 0.6; // 0 = Merged, 0.6 = Split

        if (leftRef.current && rightRef.current) {
            // Smooth lerp to target position
            leftRef.current.position.x = THREE.MathUtils.lerp(leftRef.current.position.x, -splitDistance, 0.1);
            rightRef.current.position.x = THREE.MathUtils.lerp(rightRef.current.position.x, splitDistance, 0.1);

            // Pulse scale when listening
            const scale = isListening ? 1 + Math.sin(t * 10) * 0.1 : 1;
            leftRef.current.scale.setScalar(scale);
            rightRef.current.scale.setScalar(scale);
        }
    });

    return (
        <group ref={groupRef} onClick={onClick} onPointerOver={() => document.body.style.cursor = 'pointer'} onPointerOut={() => document.body.style.cursor = 'auto'}>
            {/* Connector energy between parts */}
            {!isActive && (
                <pointLight position={[0, 0, 0]} intensity={2} color="#8b5cf6" distance={2} />
            )}

            {/* Left Hemisphere */}
            <Sphere ref={leftRef} args={[0.4, 32, 32]} position={[-0.5, 0, 0]}>
                <MeshDistortMaterial
                    color={isActive ? "#a78bfa" : "#4c1d95"} // Brighter when active
                    attach="material"
                    distort={0.4}
                    speed={2}
                    roughness={0.2}
                    metalness={0.8}
                />
            </Sphere>

            {/* Right Hemisphere */}
            <Sphere ref={rightRef} args={[0.4, 32, 32]} position={[0.5, 0, 0]}>
                <MeshDistortMaterial
                    color={isActive ? "#a78bfa" : "#4c1d95"}
                    attach="material"
                    distort={0.4}
                    speed={2}
                    roughness={0.2}
                    metalness={0.8}
                />
            </Sphere>

            {/* Glow Halo */}
            {isActive && (
                <pointLight position={[0, 0, 2]} intensity={3} color="#a78bfa" distance={5} />
            )}
        </group>
    );
};
