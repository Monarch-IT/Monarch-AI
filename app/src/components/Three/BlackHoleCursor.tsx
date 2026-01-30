import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface BlackHoleCursorProps {
    handPos: { x: number, y: number } | null;
    isActive: boolean;
}

export function BlackHoleCursor({ handPos, isActive }: BlackHoleCursorProps) {
    const groupRef = useRef<THREE.Group>(null);
    const ringRef = useRef<THREE.Mesh>(null);
    const coreRef = useRef<THREE.Mesh>(null);

    useFrame((state, delta) => {
        if (!groupRef.current || !handPos || !isActive) return;

        // Map hand position to 3D space with tighter bounds
        const targetX = (handPos.x - 0.5) * 10;
        const targetY = (0.5 - handPos.y) * 6.5;

        groupRef.current.position.lerp(new THREE.Vector3(targetX, targetY, 0), 0.1);

        // Rotate rings slowly
        if (ringRef.current) {
            ringRef.current.rotation.z += delta * 1;
            ringRef.current.rotation.x += delta * 0.3;
        }

        // Pulse core subtly
        if (coreRef.current) {
            const scale = 0.08 + Math.sin(state.clock.elapsedTime * 2) * 0.02;
            coreRef.current.scale.setScalar(scale);
        }
    });

    if (!isActive) return null;

    return (
        <group ref={groupRef}>
            {/* Outer Ring - Smaller and more transparent */}
            <mesh ref={ringRef}>
                <torusGeometry args={[0.25, 0.015, 16, 64]} />
                <meshStandardMaterial
                    color="#a78bfa"
                    emissive="#a78bfa"
                    emissiveIntensity={1.5}
                    transparent
                    opacity={0.4}
                />
            </mesh>

            {/* Inner Black Hole Core - Smaller */}
            <mesh ref={coreRef}>
                <sphereGeometry args={[0.08, 32, 32]} />
                <meshStandardMaterial
                    color="#000000"
                    emissive="#1a1a1a"
                    emissiveIntensity={0.2}
                />
            </mesh>

            {/* Glow Halo - More subtle */}
            <pointLight intensity={0.3} color="#a78bfa" distance={2} />
        </group>
    );
}
