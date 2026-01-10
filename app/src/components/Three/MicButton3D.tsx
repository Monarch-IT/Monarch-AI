import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { MeshDistortMaterial, Sphere } from '@react-three/drei';
import * as THREE from 'three';

interface MicButton3DProps {
    isListening: boolean;
    isActive: boolean;
    isExpanded?: boolean;
    handPos?: { x: number, y: number } | null; // New prop for gravity effect
    onClick: () => void;
}

export const MicButton3D = ({ isListening, isActive, isExpanded = false, handPos, form = 'cosmic', onClick }: MicButton3DProps & { form?: string }) => {
    const groupRef = useRef<THREE.Group>(null!);
    const holeRef = useRef<THREE.Mesh>(null!);
    const diskRef = useRef<THREE.Points>(null!);
    const shellRef = useRef<THREE.Points>(null!);

    // --- PARTICLE GENERATION ---
    // User mid-review: "Slightly fewer particles, but denser (larger size/thick look)"
    const diskCount = 800;
    const shellCount = 600;

    const diskData = useMemo(() => {
        const pos = new Float32Array(diskCount * 3);
        const cols = new Float32Array(diskCount * 3);
        const color = new THREE.Color();

        for (let i = 0; i < diskCount; i++) {
            const theta = Math.random() * Math.PI * 2;
            const r = 0.6 + Math.pow(Math.random(), 1.5) * 1.8;

            pos[i * 3] = r * Math.cos(theta);
            pos[i * 3 + 1] = (Math.random() - 0.5) * 0.05;
            pos[i * 3 + 2] = r * Math.sin(theta);

            const h = 0.7 + (Math.random() * 0.15); // Monarch colors
            color.setHSL(h, 0.9, 0.6);
            cols[i * 3] = color.r;
            cols[i * 3 + 1] = color.g;
            cols[i * 3 + 2] = color.b;
        }
        return { pos, cols };
    }, []);

    const shellData = useMemo(() => {
        const pos = new Float32Array(shellCount * 3);
        const cols = new Float32Array(shellCount * 3);
        const color = new THREE.Color();

        for (let i = 0; i < shellCount; i++) {
            // Spherical distribution (Photon Sphere)
            const phi = Math.acos(2 * Math.random() - 1);
            const theta = 2 * Math.PI * Math.random();
            const r = 0.55 + Math.random() * 0.15; // Tight shell around horizon

            pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
            pos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
            pos[i * 3 + 2] = r * Math.cos(phi);

            color.setHSL(0.75, 0.8, 0.7);
            cols[i * 3] = color.r;
            cols[i * 3 + 1] = color.g;
            cols[i * 3 + 2] = color.b;
        }
        return { pos, cols };
    }, []);

    useFrame((state) => {
        const t = state.clock.elapsedTime;

        // --- GRAVITY CALCULATION ---
        let gravityForce = 1.0;
        if (handPos) {
            // Calculate distance from screen center (0.5, 0.5) to handPos
            const dx = handPos.x - 0.5;
            const dy = handPos.y - 0.5;
            const dist = Math.sqrt(dx * dx + dy * dy);
            // Invert distance: closer hand -> higher force. Max force at dist=0
            gravityForce = THREE.MathUtils.clamp(1.0 + (0.5 - dist) * 4.0, 1.0, 3.0);
        }

        // --- TRANSFORMATION DYNAMICS ---
        const isExpanding = form === 'expanding';
        const isMorphing = form === 'morphing';
        const isHuman = form === 'human';

        let targetScale = 1.0;
        let targetOpacity = 1.0;

        if (isExpanding) {
            targetScale = 12.0; // Huge expansion to match Head's start
            targetOpacity = 0.9;
        } else if (isMorphing) {
            targetScale = 8.0;   // Shrinking as Head takes over
            targetOpacity = 0.5; // Shared volume
        } else if (isHuman) {
            targetScale = 0.001; // Core absorbed
            targetOpacity = 0.0;
        }

        groupRef.current.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.06);

        // 1. EVENT HORIZON DYNAMICS
        if (holeRef.current) {
            const material = holeRef.current.material as any;
            if (material) {
                material.opacity = THREE.MathUtils.lerp(material.opacity, targetOpacity, 0.1);

                const listeningBoost = (isListening || isExpanding) ? 2.0 : 0.0;
                const targetDistort = 0.2 + (gravityForce - 1.0) * 0.4 + (isExpanding ? 2.0 : 0);
                const targetSpeed = 1.0 + (gravityForce - 1.0) * 1.5 + listeningBoost;

                material.distort = THREE.MathUtils.lerp(material.distort, targetDistort, 0.05);
                material.speed = THREE.MathUtils.lerp(material.speed, targetSpeed, 0.05);
            }
            holeRef.current.rotation.y = t * 0.15 * gravityForce;
        }

        // 2. ACCRETION DISK DYNAMICS
        if (diskRef.current) {
            const baseSpin = isExpanded ? 3.0 : 1.0;
            diskRef.current.rotation.y += 0.01 * baseSpin * gravityForce;

            // Interaction: Pull disk inward on gravity
            const targetDiskScale = isExpanded ? 0.6 : 1.0;
            const pullScale = targetDiskScale / (gravityForce * 0.8);
            diskRef.current.scale.lerp(new THREE.Vector3(pullScale, 1.0, pullScale), 0.1);
        }

        // 3. PHOTON SHELL DISTORTION
        if (shellRef.current) {
            shellRef.current.rotation.x = t * 0.1;
            shellRef.current.rotation.z = t * 0.15 * gravityForce;
        }

        if (groupRef.current) {
            groupRef.current.rotation.y = t * 0.1;
        }
    });

    return (
        <group ref={groupRef} onClick={onClick} onPointerOver={() => document.body.style.cursor = 'pointer'} onPointerOut={() => document.body.style.cursor = 'auto'}>

            {/* BLACK HOLE CORE */}
            <Sphere ref={holeRef} args={[0.45, 64, 64]}>
                <MeshDistortMaterial
                    color={"#050505"}
                    emissive={"#101010"}
                    distort={0.5}
                    speed={3}
                    roughness={0}
                    metalness={1}
                />
            </Sphere>

            {/* THICK ACCRETION DISK */}
            <points ref={diskRef}>
                <bufferGeometry>
                    <bufferAttribute attach="attributes-position" count={diskCount} array={diskData.pos} itemSize={3} args={[diskData.pos, 3]} />
                    <bufferAttribute attach="attributes-color" count={diskCount} array={diskData.cols} itemSize={3} args={[diskData.cols, 3]} />
                </bufferGeometry>
                <pointsMaterial
                    size={0.06} // Denser look
                    vertexColors
                    transparent
                    opacity={0.9}
                    sizeAttenuation={true}
                    depthWrite={false}
                    blending={THREE.AdditiveBlending}
                />
            </points>

            {/* PHOTON SHELL (Spherical surround) */}
            <points ref={shellRef}>
                <bufferGeometry>
                    <bufferAttribute attach="attributes-position" count={shellCount} array={shellData.pos} itemSize={3} args={[shellData.pos, 3]} />
                    <bufferAttribute attach="attributes-color" count={shellCount} array={shellData.cols} itemSize={3} args={[shellData.cols, 3]} />
                </bufferGeometry>
                <pointsMaterial
                    size={0.03}
                    vertexColors
                    transparent
                    opacity={0.4}
                    sizeAttenuation={true}
                    depthWrite={false}
                    blending={THREE.AdditiveBlending}
                />
            </points>

            {/* Active Glow */}
            {isActive && <pointLight position={[0, 0, 0]} intensity={3} color="#a78bfa" distance={5} />}

            {/* Fresnel Rim */}
            <Sphere args={[0.47, 32, 32]}>
                <meshPhongMaterial color="#4c1d95" transparent opacity={0.2} side={THREE.BackSide} emissive="#8b5cf6" emissiveIntensity={0.6} />
            </Sphere>

        </group>
    );
};
