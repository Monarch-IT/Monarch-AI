import { useRef, useState, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text, RoundedBox, Float } from '@react-three/drei';
import * as THREE from 'three';
import { invoke } from '@tauri-apps/api/core';

interface HolographicKeyboardProps {
    handPos: { x: number, y: number } | null;
    gesture: string;
    isActive: boolean;
}

const KEYS_EN = [
    ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
    ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
    ['Z', 'X', 'C', 'V', 'B', 'N', 'M', '⌫']
];

const KEYS_RU = [
    ['Й', 'Ц', 'У', 'К', 'Е', 'Н', 'Г', 'Ш', 'Щ', 'З'],
    ['Ф', 'Ы', 'В', 'А', 'П', 'Р', 'О', 'Л', 'Д'],
    ['Я', 'Ч', 'С', 'М', 'И', 'Т', 'Ь', '⌫']
];

export function HolographicKeyboard({ handPos, gesture, isActive }: HolographicKeyboardProps) {
    const groupRef = useRef<THREE.Group>(null);
    const [typed, setTyped] = useState("");
    const [isRussian, setIsRussian] = useState(true);
    const [hoveredKey, setHoveredKey] = useState<string | null>(null);
    const lastKeyTime = useRef(0);
    const cursorPos = useRef<[number, number]>([0, 0]);

    const KEYS = isRussian ? KEYS_RU : KEYS_EN;

    useFrame(() => {
        if (!groupRef.current || !handPos || !isActive) return;

        // Map hand to keyboard grid
        cursorPos.current = [
            Math.floor((handPos.x) * 10),
            Math.floor((handPos.y) * 3)
        ];

        // Detect hover and key press
        const rowIdx = Math.max(0, Math.min(2, cursorPos.current[1]));
        const colIdx = Math.max(0, Math.min(KEYS[rowIdx].length - 1, cursorPos.current[0]));
        const key = KEYS[rowIdx][colIdx];
        setHoveredKey(key);

        // Handle key press via gesture
        if (gesture === 'INDEX_POKE' && Date.now() - lastKeyTime.current > 300) {
            if (key === '⌫') {
                setTyped(prev => prev.slice(0, -1));
            } else {
                setTyped(prev => prev + key);
            }
            lastKeyTime.current = Date.now();
        }

        // Toggle language via middle poke
        if (gesture === 'MIDDLE_POKE' && Date.now() - lastKeyTime.current > 500) {
            setIsRussian(prev => !prev);
            lastKeyTime.current = Date.now();
        }
    });

    // Auto-type to active window
    useEffect(() => {
        if (typed.length > 0 && typed.endsWith(' ')) {
            invoke('type_text', { text: typed.trim() }).catch(console.error);
            setTyped('');
        }
    }, [typed]);

    if (!isActive) return null;

    return (
        <group ref={groupRef} position={[0, -2, 3]} rotation={[-0.6, 0, 0]}>
            {/* Display Area */}
            <Float speed={1} rotationIntensity={0.1} floatIntensity={0.3}>
                <RoundedBox args={[8, 1.2, 0.1]} position={[0, 3, 0]} radius={0.1}>
                    <meshStandardMaterial color="#0a0a0a" emissive="#1a1a2e" transparent opacity={0.85} />
                </RoundedBox>
                <Text position={[0, 3, 0.1]} fontSize={0.5} color="#a78bfa" font="/fonts/Outfit-Bold.ttf" anchorX="center" anchorY="middle">
                    {typed || (isRussian ? "ВВЕДИТЕ ТЕКСТ" : "TYPE HERE")}
                </Text>
                <Text position={[3.5, 3, 0.1]} fontSize={0.25} color={isRussian ? "#10b981" : "#3b82f6"} font="/fonts/Outfit-Bold.ttf">
                    {isRussian ? "RU" : "EN"}
                </Text>
            </Float>

            {/* Keyboard Grid */}
            {KEYS.map((row, i) => (
                <group key={i} position={[0, -i * 1.1, 0]}>
                    {row.map((key, j) => {
                        const isHovered = hoveredKey === key;
                        return (
                            <group key={j} position={[j * 0.95 - (row.length * 0.95) / 2 + 0.5, 0, 0]}>
                                <RoundedBox args={[0.85, 0.85, 0.15]} radius={0.08}>
                                    <meshStandardMaterial
                                        color={isHovered ? "#a78bfa" : "#1a1a2e"}
                                        emissive={isHovered ? "#a78bfa" : "#2e1065"}
                                        emissiveIntensity={isHovered ? 1 : 0.3}
                                        transparent
                                        opacity={0.8}
                                        metalness={0.5}
                                        roughness={0.2}
                                    />
                                </RoundedBox>
                                <Text position={[0, 0, 0.1]} fontSize={0.35} color={isHovered ? "#000" : "#fff"} font="/fonts/Outfit-Bold.ttf" anchorX="center" anchorY="middle">
                                    {key}
                                </Text>
                            </group>
                        );
                    })}
                </group>
            ))}

            {/* Space Bar */}
            <group position={[0, -3.3, 0]}>
                <RoundedBox args={[5, 0.7, 0.15]} radius={0.08} onClick={() => setTyped(prev => prev + ' ')}>
                    <meshStandardMaterial color="#1a1a2e" emissive="#2e1065" emissiveIntensity={0.3} transparent opacity={0.8} />
                </RoundedBox>
                <Text position={[0, 0, 0.1]} fontSize={0.25} color="#888" font="/fonts/Outfit-Bold.ttf">SPACE</Text>
            </group>
        </group>
    );
}
