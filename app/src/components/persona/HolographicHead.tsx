import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Float, MeshDistortMaterial, Sphere } from '@react-three/drei';
import * as THREE from 'three';

export const HolographicHead: React.FC = () => {
    const meshRef = useRef<THREE.Mesh>(null);
    const particlesRef = useRef<THREE.Points>(null);

    useFrame((state) => {
        const t = state.clock.getElapsedTime();
        if (meshRef.current) {
            meshRef.current.rotation.y = Math.sin(t * 0.2) * 0.2;
            meshRef.current.position.y = Math.sin(t * 0.5) * 0.1;
        }
        if (particlesRef.current) {
            particlesRef.current.rotation.y = t * 0.1;
        }
    });

    return (
        <group>
            {/* Core Humanoid Shape (Abstracted as a refined sphere-mesh for stability) */}
            <Float speed={2} rotationIntensity={0.5} floatIntensity={0.5}>
                <Sphere ref={meshRef} args={[1.5, 64, 64]}>
                    <MeshDistortMaterial
                        color="#a855f7"
                        speed={1}
                        distort={0.2}
                        radius={1}
                        emissive="#6b21a8"
                        emissiveIntensity={0.5}
                        transparent
                        opacity={0.8}
                        metalness={0.8}
                        roughness={0.2}
                    />
                </Sphere>
            </Float>

            {/* Neural Connections Glow */}
            <mesh scale={1.2}>
                <sphereGeometry args={[1.5, 32, 32]} />
                <meshPhongMaterial
                    color="#9333ea"
                    transparent
                    opacity={0.1}
                    wireframe
                />
            </mesh>

            {/* Floating Data Particles */}
            <Points ref={particlesRef} />
        </group>
    );
};

const Points = React.forwardRef<THREE.Points>((_, ref) => {
    const count = 1000;
    const positions = React.useMemo(() => {
        const pos = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
            pos[i * 3] = (Math.random() - 0.5) * 6;
            pos[i * 3 + 1] = (Math.random() - 0.5) * 6;
            pos[i * 3 + 2] = (Math.random() - 0.5) * 6;
        }
        return pos;
    }, []);

    return (
        <points ref={ref}>
            <bufferGeometry>
                <bufferAttribute
                    attach="attributes-position"
                    count={count}
                    array={positions}
                    itemSize={3}
                />
            </bufferGeometry>
            <pointsMaterial
                size={0.02}
                color="#c084fc"
                transparent
                opacity={0.6}
                sizeAttenuation
            />
        </points>
    );
});
