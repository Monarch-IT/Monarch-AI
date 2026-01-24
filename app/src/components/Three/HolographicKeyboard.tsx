import { useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';

interface HolographicKeyboardProps {
    handPos: { x: number, y: number } | null;
    isPinching: boolean;
    isActive: boolean;
}

const KEYS = [
    ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
    ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
    ['Z', 'X', 'C', 'V', 'B', 'N', 'M']
];

export function HolographicKeyboard({ handPos, isPinching, isActive }: HolographicKeyboardProps) {
    const groupRef = useRef<THREE.Group>(null);
    const [typed, setTyped] = useState("");
    const lastKeyTime = useRef(0);

    useFrame((state) => {
        if (!groupRef.current || !handPos || !isActive) return;

        // Make keyboard follow hand gently
        const targetX = (handPos.x - 0.5) * 8;
        const targetY = (0.5 - handPos.y) * 6 - 2;

        groupRef.current.position.lerp(new THREE.Vector3(targetX, targetY, 2), 0.1);
        groupRef.current.rotation.x = -0.5;
    });

    if (!isActive) return null;

    return (
        <group ref={groupRef}>
            {/* Display Area */}
            <RoundedBox args={[6, 1, 0.1]} position={[0, 2.5, 0]} radius={0.1}>
                <meshStandardMaterial color="#000000" emissive="#555555" transparent opacity={0.5} />
                <Text position={[0, 0, 0.1]} fontSize={0.4} color="#a78bfa" anchorX="center" anchorY="middle">
                    {typed || "TYPE HERE"}
                </Text>
            </RoundedBox>

            {KEYS.map((row, i) => (
                <group key={i} position={[0, -i * 1.2, 0]}>
                    {row.map((key, j) => (
                        <group key={j} position={[j * 1.1 - (row.length * 1.1) / 2, 0, 0]}>
                            <RoundedBox
                                args={[1, 1, 0.2]}
                                radius={0.1}
                                onClick={() => {
                                    setTyped(prev => prev + key);
                                }}
                            >
                                <meshStandardMaterial
                                    color="#a78bfa"
                                    transparent
                                    opacity={0.3}
                                    emissive="#a78bfa"
                                    emissiveIntensity={0.2}
                                />
                                <Text position={[0, 0, 0.15]} fontSize={0.5} color="white">
                                    {key}
                                </Text>
                            </RoundedBox>
                        </group>
                    ))}
                </group>
            ))}
        </group>
    );
}
