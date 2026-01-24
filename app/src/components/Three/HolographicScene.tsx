import * as THREE from 'three';
import { Sphere, Float, MeshDistortMaterial } from '@react-three/drei';

export interface HolographicElement {
    type: 'box' | 'sphere' | 'cylinder' | 'torus' | 'text';
    position: [number, number, number];
    rotation?: [number, number, number];
    scale?: [number, number, number];
    color: string;
    text?: string;
    opacity?: number;
}

interface HolographicSceneProps {
    elements: HolographicElement[];
    isActive: boolean;
}

export function HolographicScene({ elements, isActive }: HolographicSceneProps) {
    if (!isActive || !elements.length) return null;

    return (
        <group>
            {elements.map((el, i) => {
                const Material = <meshStandardMaterial
                    color={el.color}
                    emissive={el.color}
                    emissiveIntensity={0.5}
                    transparent
                    opacity={el.opacity || 0.6}
                />;

                switch (el.type) {
                    case 'box':
                        return (
                            <Box key={i} position={el.position} rotation={el.rotation} scale={el.scale}>
                                {Material}
                            </Box>
                        );
                    case 'sphere':
                        return (
                            <Sphere key={i} position={el.position} rotation={el.rotation} scale={el.scale}>
                                {Material}
                            </Sphere>
                        );
                    case 'text':
                        return (
                            <Text key={i} position={el.position} rotation={el.rotation} fontSize={0.5} color={el.color}>
                                {el.text || ""}
                            </Text>
                        );
                    default:
                        return null;
                }
            })}
        </group>
    );
}
