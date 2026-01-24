import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface CrownParticlesProps {
    count?: number;
    radius?: number;
    handPos?: { x: number, y: number } | null;
    proximity?: number;
    isExpanded?: boolean;
}

export const CrownParticles = ({
    count = 4000,
    radius = 4,
    handPos,
    proximity = 0.05,
    isExpanded = false,
    mode = 'cosmic'
}: CrownParticlesProps & { mode?: string }) => {
    const points = useRef<THREE.Points>(null!);
    const targetRotation = useRef({ x: 0, y: 0 });

    // Generate particles with specific logic for Contour vs Volume
    const { positions, colors } = useMemo(() => {
        const pos = new Float32Array(count * 3);
        const cols = new Float32Array(count * 3);
        const baseColor = new THREE.Color();

        const contourCount = Math.floor(count * 0.25); // 25% for the bright white outline
        const volumeCount = count - contourCount;     // 75% for the colored inside

        // Helper for Crown Shape
        const getCrownHeight = (theta: number) => {
            const spikes = 5;
            // Cosine wave for spikes. +1 makes it 0..2, results in smooth peaks
            return 1.0 + Math.cos(theta * spikes);
        };

        let ptr = 0;

        // 1. CONTOUR PARTICLES (Bright White, Defining the Shape)
        for (let i = 0; i < contourCount; i++) {
            const theta = (i / contourCount) * Math.PI * 2;
            const hBase = getCrownHeight(theta);

            // Subtle noise on the contour
            const jitter = 0.05;

            const r = radius + (Math.random() - 0.5) * jitter;
            const h = hBase * 1.5 + (Math.random() - 0.5) * jitter;

            const x = r * Math.cos(theta);
            const z = r * Math.sin(theta);
            const y = h - 1.0; // Center vertically slightly

            pos[ptr] = x;
            pos[ptr + 1] = y;
            pos[ptr + 2] = z;

            // COLOR: Bright White for contour
            cols[ptr] = 1.0;
            cols[ptr + 1] = 1.0;
            cols[ptr + 2] = 1.0;

            ptr += 3;
        }

        // 2. VOLUME PARTICLES (Colored, Filling the Inside)
        for (let i = 0; i < volumeCount; i++) {
            // Random angle
            const theta = Math.random() * Math.PI * 2;
            const hMax = getCrownHeight(theta) * 1.5;

            // Random radius logic from original
            const rOffset = Math.random();
            const r = (radius * 0.5) + (rOffset * radius * 0.5);

            const x = r * Math.cos(theta);
            const z = r * Math.sin(theta);

            const y = (Math.random() * hMax) - 1.0;

            pos[ptr] = x;
            pos[ptr + 1] = y;
            pos[ptr + 2] = z;

            // COLOR: Monarch Theme (Purples, Blues, Pinks)
            const hue = 0.7 + (Math.random() * 0.15);
            const lightness = 0.4 + (rOffset * 0.4);

            baseColor.setHSL(hue, 0.9, lightness);

            cols[ptr] = baseColor.r;
            cols[ptr + 1] = baseColor.g;
            cols[ptr + 2] = baseColor.b;

            ptr += 3;
        }

        return { positions: pos, colors: cols };
    }, [count, radius]);

    useFrame((state) => {
        if (!points.current) return;

        const isHuman = mode === 'human';
        const isExpanding = mode === 'expanding';

        // Expansion & Placement Logic
        // proximity is maxScaleSq (square distance between nodes 0 and 9)
        // Typically range is 0.01 (far) to 0.15 (very close)
        const proximityBoost = isExpanded ? THREE.MathUtils.clamp(proximity * 60, 0, 8.0) : 0;
        const targetScale = isHuman ? 0.45 : (isExpanded ? 3.0 + proximityBoost : 1.0);
        const targetY = isHuman ? 1.65 : 0; // Sits perfectly on top of r=1.5 head

        // Smoothing: using a lower lerp factor (0.05-0.1) at 60-120fps produces buttery motion
        const lerpSpeed = isExpanded ? 0.12 : 0.08;
        points.current.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), lerpSpeed);
        points.current.position.y = THREE.MathUtils.lerp(points.current.position.y, targetY, lerpSpeed);

        // Rotation Animation
        points.current.rotation.y += 0.002 + (isExpanded ? 0.01 : 0);

        // Interaction Logic
        let targetX = 0;
        let targetY_rot = 0;

        if (handPos) {
            targetX = (handPos.y - 0.5) * 1.5;
            targetY_rot = (handPos.x - 0.5) * 1.5;
        } else {
            targetX = state.pointer.y * 0.2;
            targetY_rot = state.pointer.x * 0.2;
        }

        targetRotation.current.x = THREE.MathUtils.lerp(targetRotation.current.x, targetX, 0.1);
        targetRotation.current.y = THREE.MathUtils.lerp(targetRotation.current.y, targetY_rot, 0.1);

        points.current.rotation.x = targetRotation.current.x;
        points.current.rotation.z = targetRotation.current.y * 0.2;
    });

    return (
        <points ref={points}>
            <bufferGeometry>
                <bufferAttribute
                    attach="attributes-position"
                    args={[positions, 3]}
                />
                <bufferAttribute
                    attach="attributes-color"
                    args={[colors, 3]}
                />
            </bufferGeometry>
            <pointsMaterial
                size={0.035}
                vertexColors
                transparent
                opacity={0.9}
                sizeAttenuation={true}
                depthWrite={false}
                blending={THREE.AdditiveBlending}
            />
        </points>
    );
};
