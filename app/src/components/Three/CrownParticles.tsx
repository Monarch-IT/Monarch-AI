import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface CrownParticlesProps {
    count?: number;
    radius?: number;
    handPos?: { x: number, y: number } | null;
    isExpanded?: boolean;
}

export const CrownParticles = ({ count = 4000, radius = 4, handPos, isExpanded = false }: CrownParticlesProps) => {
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

            // Calculate Position
            // x = r * cos(theta)
            // z = r * sin(theta)
            // y = calculated height based on angle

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

            // Random radius (Gaussian-ish bias towards edge looks better, but simple random is fine)
            // We want them MAINLY near the edge but filling inward
            const rOffset = Math.random();
            const r = (radius * 0.5) + (rOffset * radius * 0.5); // Fill outer 50% mostly

            const x = r * Math.cos(theta);
            const z = r * Math.sin(theta);

            // Random height within the crown spike bound
            const y = (Math.random() * hMax) - 1.0;

            pos[ptr] = x;
            pos[ptr + 1] = y;
            pos[ptr + 2] = z;

            // COLOR: Monarch Theme (Purples, Blues, Pinks)
            // H: 0.7-0.8 (Purple/Magenta), S: 0.8, L: 0.5-0.8
            // Outer particles brighter, inner darker
            const hue = 0.7 + (Math.random() * 0.15); // 0.7 = Purple, 0.85 = Pinkish
            const lightness = 0.4 + (rOffset * 0.4);   // Outer particles lighter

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

        // Expansion Logic (Galaxy Mode)
        const targetScale = isExpanded ? 3.0 : 1.0;
        // Using lerp for smooth transition
        points.current.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.05);

        // Rotation Animation
        points.current.rotation.y += 0.002 + (isExpanded ? 0.01 : 0);

        // Interaction Logic
        let targetX = 0;
        let targetY = 0;

        if (handPos) {
            // Hand control map
            targetX = (handPos.y - 0.5) * 1.5;
            targetY = (handPos.x - 0.5) * 1.5;
        } else {
            // Mouse parallax
            targetX = state.pointer.y * 0.2;
            targetY = state.pointer.x * 0.2;
        }

        targetRotation.current.x = THREE.MathUtils.lerp(targetRotation.current.x, targetX, 0.1);
        targetRotation.current.y = THREE.MathUtils.lerp(targetRotation.current.y, targetY, 0.1);

        points.current.rotation.x = targetRotation.current.x;
        points.current.rotation.z = targetRotation.current.y * 0.2; // Tilt Z slightly on Y rotation
    });

    return (
        <points ref={points}>
            <bufferGeometry>
                <bufferAttribute
                    attach="attributes-position"
                    count={positions.length / 3}
                    array={positions}
                    itemSize={3}
                    args={[positions, 3]}
                />
                <bufferAttribute
                    attach="attributes-color"
                    count={colors.length / 3}
                    array={colors}
                    itemSize={3}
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
