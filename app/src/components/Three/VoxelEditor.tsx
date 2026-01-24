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
    isPinching: boolean;
    isActive: boolean;
}

export function VoxelEditor({ handPos, isPinching, isActive }: VoxelEditorProps) {
    const [voxels, setVoxels] = useState<Voxel[]>([]);
    const hoverRef = useRef<THREE.Mesh>(null);
    const lastActionTime = useRef(0);

    const [cursorPos, setCursorPos] = useState<[number, number, number]>([0, 0, 0]);

    useFrame((state) => {
        if (!handPos || !isActive) return;

        // Map normalized hand pos to a 3D grid point
        const x = Math.round((handPos.x - 0.5) * 10);
        const y = Math.round((0.5 - handPos.y) * 10);
        const z = 0; // Keeping it 2D-plane for simple voxel editing

        setCursorPos([x, y, z]);

        if (hoverRef.current) {
            hoverRef.current.position.set(x, y, z);
        }

        // Handle Placement
        if (isPinching && Date.now() - lastActionTime.current > 500) {
            const existing = voxels.findIndex(v =>
                v.position[0] === x && v.position[1] === y && v.position[2] === z
            );

            if (existing !== -1) {
                // Remove
                setVoxels(prev => prev.filter((_, i) => i !== existing));
            } else {
                // Add
                setVoxels(prev => [...prev, { position: [x, y, z], color: '#a78bfa' }]);
            }
            lastActionTime.current = Date.now();
        }
    });

    if (!isActive) return null;

    return (
        <group>
            <Grid
                infiniteGrid
                fadeDistance={20}
                sectionSize={1}
                sectionColor="#a78bfa"
                sectionThickness={1.5}
                cellColor="#ffffff"
                cellThickness={0.5}
                position={[0, -0.5, 0]}
                rotation={[Math.PI / 2, 0, 0]}
            />

            {voxels.map((v, i) => (
                <Box key={i} position={v.position} args={[0.9, 0.9, 0.9]}>
                    <meshStandardMaterial
                        color={v.color}
                        emissive={v.color}
                        emissiveIntensity={0.5}
                        transparent
                        opacity={0.8}
                    />
                </Box>
            ))}

            {/* Ghost Cursor */}
            <mesh ref={hoverRef} position={cursorPos}>
                <boxGeometry args={[1, 1, 1]} />
                <meshStandardMaterial color="#ffffff" transparent opacity={0.2} wireframe />
            </mesh>
        </group>
    );
}
