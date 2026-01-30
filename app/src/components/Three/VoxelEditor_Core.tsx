import { useState, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Box, Grid } from '@react-three/drei';
import * as THREE from 'three';

interface Voxel {
    position: [number, number, number];
    color: string;
}

interface VoxelEditorProps {
    handPos: { x: number, y: number } | null;
    proximity: number; // For Z-axis control
    gesture: string;
    isActive: boolean;
}

const PALETTE = ['#a78bfa', '#ec4899', '#3b82f6', '#10b981', '#f59e0b'];

export function VoxelEditor({ handPos, proximity, gesture, isActive }: VoxelEditorProps) {
    const [voxels, setVoxels] = useState<Voxel[]>([]);
    const [colorIndex, setColorIndex] = useState(0);
    const hoverRef = useRef<THREE.Mesh>(null);
    const lastActionTime = useRef(0);

    const [cursorPos, setCursorPos] = useState<[number, number, number]>([0, 0, 0]);

    useFrame(() => {
        if (!handPos || !isActive) return;

        // Map normalized hand pos to a 3D grid point
        // Sensitivity: X: -5 to 5, Y: -5 to 5
        const x = Math.round((handPos.x - 0.5) * 12);
        const y = Math.round((0.5 - handPos.y) * 12);

        // Z-axis from proximity (depth)
        // normalized proximity usually 0.01 to 0.1
        const z = Math.round((proximity - 0.05) * 80);

        const cappedPos: [number, number, number] = [
            Math.max(-8, Math.min(8, x)),
            Math.max(-8, Math.min(8, y)),
            Math.max(-8, Math.min(8, z))
        ];

        setCursorPos(cappedPos);

        if (hoverRef.current) {
            hoverRef.current.position.set(...cappedPos);
        }

        // Handle Placement (Index Poke Gesture)
        if (gesture) console.log("VoxelGesture:", gesture);
        if (gesture === 'INDEX_POKE') {
            console.log("Voxel: POKE DETECTED. Time Delta:", Date.now() - lastActionTime.current);
            if (Date.now() - lastActionTime.current > 400) {
                const [cx, cy, cz] = cappedPos;
                const existing = voxels.findIndex(v =>
                    v.position[0] === cx && v.position[1] === cy && v.position[2] === cz
                );

                if (existing !== -1) {
                    // Remove existing block
                    setVoxels(prev => prev.filter((_, i) => i !== existing));
                } else {
                    // Place new block
                    setVoxels(prev => [...prev, { position: [cx, cy, cz], color: PALETTE[colorIndex] }]);
                }
                lastActionTime.current = Date.now();
            }
        }

        // Palette Rotation (Sweep/Middle Gesture)
        if (gesture === 'MIDDLE_POKE' && Date.now() - lastActionTime.current > 500) {
            setColorIndex(prev => (prev + 1) % PALETTE.length);
            lastActionTime.current = Date.now();
        }
    });

    if (!isActive) return null;

    return (
        <group>
            {/* Architectural Grid System */}
            <Grid
                infiniteGrid
                fadeDistance={30}
                sectionSize={1}
                sectionColor={PALETTE[colorIndex]}
                sectionThickness={2}
                cellColor="#2e1065"
                cellThickness={0.8}
                position={[0, -0.05, 0]}
                rotation={[Math.PI / 2, 0, 0]}
            />

            {/* Voxel Structure */}
            {voxels.map((v, i) => (
                <Box key={i} position={v.position} args={[0.95, 0.95, 0.95]}>
                    <meshStandardMaterial
                        color={v.color}
                        emissive={v.color}
                        emissiveIntensity={1.5}
                        transparent
                        opacity={0.7}
                        metalness={0.9}
                        roughness={0.1}
                    />
                    {/* Inner Core for Depth Effect */}
                    <Box args={[0.4, 0.4, 0.4]}>
                        <meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={2} />
                    </Box>
                </Box>
            ))}

            {/* Holographic Cursor */}
            <mesh ref={hoverRef} position={cursorPos}>
                <boxGeometry args={[1.05, 1.05, 1.05]} />
                <meshStandardMaterial
                    color={PALETTE[colorIndex]}
                    transparent
                    opacity={0.3}
                    wireframe
                />
                <pointLight intensity={1} color={PALETTE[colorIndex]} />
            </mesh>

            {/* Floating Palette Label (Temporarily disabled for build) */}
            {/* <Float speed={2} rotationIntensity={0.5} floatIntensity={0.5}>
                <DreiText
                    position={[cursorPos[0], cursorPos[1] + 1.5, cursorPos[2]]}
                    fontSize={0.2}
                    color={PALETTE[colorIndex]}
                    font="/fonts/Outfit-Bold.ttf"
                    anchorX="center"
                    anchorY="middle"
                >
                    ARCHITECT MODE: {PALETTE[colorIndex].toUpperCase()}
                </DreiText>
            </Float> */}
        </group>
    );
}
