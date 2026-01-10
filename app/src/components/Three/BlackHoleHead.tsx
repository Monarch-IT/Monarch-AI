import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { Sphere, MeshDistortMaterial } from '@react-three/drei';
import * as THREE from 'three';

interface BlackHoleHeadProps {
    isActive: boolean;
    isMorphing: boolean;
    handPos?: { x: number, y: number } | null;
    isSpeaking: boolean;
}

export const BlackHoleHead = ({ isActive, isMorphing: _isMorphing, handPos, isSpeaking: _isSpeaking }: BlackHoleHeadProps) => {
    const groupRef = useRef<THREE.Group>(null!);
    const shellRef = useRef<THREE.Mesh>(null!);
    const eyeParticlesRef = useRef<THREE.Points>(null!);
    const crownRef = useRef<THREE.Points>(null!);

    // 1. Crown (Accretion Disk) - Reduced and on top
    const crownCount = 800;
    const crownData = useMemo(() => {
        const pos = new Float32Array(crownCount * 3);
        const cols = new Float32Array(crownCount * 3);
        const color = new THREE.Color(0x38bdf8);

        for (let i = 0; i < crownCount; i++) {
            const theta = Math.random() * Math.PI * 2;
            const r = 0.3 + Math.random() * 0.5; // Reduced radius
            pos[i * 3] = r * Math.cos(theta);
            pos[i * 3 + 1] = 1.05 + (Math.random() - 0.5) * 0.1; // Positioned on top (maqushka)
            pos[i * 3 + 2] = r * Math.sin(theta);

            cols[i * 3] = color.r;
            cols[i * 3 + 1] = color.g;
            cols[i * 3 + 2] = color.b;
        }
        return { pos, cols };
    }, []);

    // 2. Modern Neural Eyes - Concentric Rings & Blinking
    const eyeCount = 1000;
    const eyeData = useMemo(() => {
        const pos = new Float32Array(eyeCount * 3);
        const cols = new Float32Array(eyeCount * 3);
        const targetPos = new Float32Array(eyeCount * 3);
        const color = new THREE.Color(0xffffff); // White/Bright eyes like concept

        for (let i = 0; i < eyeCount; i++) {
            // Idle state: Merge back into accretion disk rings (circular)
            const idleTheta = Math.random() * Math.PI * 2;
            const idleR = 0.8 + Math.random() * 2.0;
            pos[i * 3] = idleR * Math.cos(idleTheta);
            pos[i * 3 + 1] = (Math.random() - 0.5) * 0.1;
            pos[i * 3 + 2] = idleR * Math.sin(idleTheta);

            const isLeft = i < eyeCount / 2;
            const eyeX = isLeft ? -0.28 : 0.28;
            const eyeY = 0.08;
            const eyeZ = 1.05;

            // Concentric design: 30% pupil (dark center), 70% outer ring
            const isPupil = (i % 3 === 0);
            const r = isPupil ? Math.random() * 0.02 : 0.08 + Math.random() * 0.04;
            const angle = Math.random() * Math.PI * 2;

            targetPos[i * 3] = eyeX + Math.cos(angle) * r;
            targetPos[i * 3 + 1] = eyeY + Math.sin(angle) * r;
            targetPos[i * 3 + 2] = eyeZ;

            cols[i * 3] = color.r;
            cols[i * 3 + 1] = color.g;
            cols[i * 3 + 2] = color.b;
        }
        return { pos, targetPos, cols };
    }, []);

    const morphFactor = useRef(0);
    const blinkFactor = useRef(1);

    useFrame((state) => {
        if (!groupRef.current) return;
        const t = state.clock.elapsedTime;

        morphFactor.current = THREE.MathUtils.lerp(morphFactor.current, isActive ? 1 : 0, 0.05);

        // 3. SCALING & BREATHING
        const breathingPulse = Math.sin(t * 1.5) * 0.003;
        const baseSize = 0.6 + morphFactor.current * 0.45; // Increased head size
        const breathe = baseSize + (isActive ? breathingPulse : 0);

        const scaleX = breathe * (1 + morphFactor.current * 0.04);
        const scaleY = breathe * (1 + morphFactor.current * 0.3);
        const scaleZ = breathe * (1 + morphFactor.current * 0.04);

        groupRef.current.scale.set(scaleX, scaleY, scaleZ);
        groupRef.current.position.y = Math.sin(t * 1.0) * (0.008 + morphFactor.current * 0.015);

        // Blinking Logic
        if (Math.random() > 0.992 && blinkFactor.current >= 0.9) blinkFactor.current = 0;
        blinkFactor.current = THREE.MathUtils.lerp(blinkFactor.current, 1, 0.15);

        // 4. CORE BODY: Wave-Oscillating
        if (shellRef.current) {
            const waveFreq = 3.2, waveAmp = 0.02;
            const surfaceWave = Math.sin(t * waveFreq) * waveAmp;

            (shellRef.current.material as any).distort = 0.08 + morphFactor.current * 0.15 + surfaceWave;
            (shellRef.current.material as any).speed = 0.4 + morphFactor.current * 0.4;

            // Apply scale waves without affecting crown position
            shellRef.current.scale.set(1, 1 + surfaceWave * 0.4, 1);
        }

        // Interaction Gaze
        const lookX = handPos ? (handPos.x - 0.5) * 0.8 : state.pointer.x * 0.5;
        const lookY = handPos ? (0.5 - handPos.y) * 0.6 : state.pointer.y * 0.4;

        if (morphFactor.current > 0.4) {
            groupRef.current.rotation.x = THREE.MathUtils.lerp(groupRef.current.rotation.x, -lookY * 0.15, 0.1);
            groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, lookX * 0.2, 0.1);
        }

        // 4. Crown Animation
        if (crownRef.current) {
            crownRef.current.rotation.y += 0.01;
            const crownOpacity = 0.2 + morphFactor.current * 0.6;
            (crownRef.current.material as THREE.PointsMaterial).opacity = crownOpacity;
        }

        // 5. Neural Eyes Update
        if (eyeParticlesRef.current) {
            const attr = eyeParticlesRef.current.geometry.attributes.position;
            const trackingSpeed = morphFactor.current > 0.3 ? 0.2 : 0.06;

            (eyeParticlesRef.current.material as THREE.PointsMaterial).opacity = 0.4 + morphFactor.current * 0.6;

            for (let i = 0; i < eyeCount; i++) {
                const ix = i * 3, iy = i * 3 + 1, iz = i * 3 + 2;

                if (morphFactor.current > 0.1) {
                    const projectionZ = 0.4 + morphFactor.current * 0.8;
                    let tx = eyeData.targetPos[ix] + lookX * projectionZ;
                    let ty = (eyeData.targetPos[iy] + lookY * projectionZ) * blinkFactor.current;
                    let tz = eyeData.targetPos[iz] + projectionZ * 0.4;

                    attr.array[ix] = THREE.MathUtils.lerp(attr.array[ix], tx, trackingSpeed);
                    attr.array[iy] = THREE.MathUtils.lerp(attr.array[iy], ty, trackingSpeed);
                    attr.array[iz] = THREE.MathUtils.lerp(attr.array[iz], tz, trackingSpeed);
                } else {
                    attr.array[ix] = THREE.MathUtils.lerp(attr.array[ix], eyeData.pos[ix], 0.02);
                    attr.array[iy] = THREE.MathUtils.lerp(attr.array[iy], eyeData.pos[iy], 0.02);
                    attr.array[iz] = THREE.MathUtils.lerp(attr.array[iz], eyeData.pos[iz], 0.02);
                }
            }
            attr.needsUpdate = true;
        }
    });

    return (
        <group>
            {/* BLACK HOLE CORE + CROWN */}
            <group ref={groupRef}>
                <Sphere ref={shellRef} args={[1, 128, 128]} renderOrder={1}>
                    <MeshDistortMaterial
                        color="#050505"
                        emissive="#000000"
                        roughness={0.03}
                        metalness={1.0}
                        distort={0.4}
                        speed={5}
                    />
                </Sphere>

                {/* SMALL TOP CROWN */}
                <points ref={crownRef} scale={0.8}>
                    <bufferGeometry>
                        <bufferAttribute attach="attributes-position" args={[crownData.pos, 3]} />
                        <bufferAttribute attach="attributes-color" args={[crownData.cols, 3]} />
                    </bufferGeometry>
                    <pointsMaterial
                        size={0.025}
                        vertexColors
                        transparent
                        opacity={0.8}
                        blending={THREE.AdditiveBlending}
                        depthWrite={false}
                    />
                </points>
            </group>

            {/* DUAL CONTACT EYES */}
            <points ref={eyeParticlesRef} renderOrder={10}>
                <bufferGeometry>
                    <bufferAttribute attach="attributes-position" args={[eyeData.pos, 3]} />
                    <bufferAttribute attach="attributes-color" args={[eyeData.cols, 3]} />
                </bufferGeometry>
                <pointsMaterial
                    size={0.028}
                    vertexColors
                    transparent
                    opacity={0.8}
                    blending={THREE.AdditiveBlending}
                    depthWrite={false}
                />
            </points>

            <pointLight intensity={isActive ? 4 : 1} color="#38bdf8" />
        </group>
    );
};
