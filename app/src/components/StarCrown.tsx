import { useEffect, useRef } from 'react';
import { Crown } from 'lucide-react';

interface StarCrownProps {
    audioData?: Uint8Array;
    isListening: boolean;
}

export const StarCrown = ({ audioData, isListening }: StarCrownProps) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const animationRef = useRef<number | undefined>(undefined);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const centerX = canvas.width / 2;
        const centerY = canvas.height / 2;
        const baseRadius = 120;
        const starCount = 12;

        const drawStar = (x: number, y: number, size: number, opacity: number, pulse: number) => {
            const spikes = 5;
            const outerRadius = size * (1 + pulse * 0.3);
            const innerRadius = size * 0.5;

            ctx.save();
            ctx.translate(x, y);

            const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, outerRadius);
            gradient.addColorStop(0, `rgba(168, 85, 247, ${opacity})`);
            gradient.addColorStop(0.5, `rgba(147, 51, 234, ${opacity * 0.7})`);
            gradient.addColorStop(1, `rgba(126, 34, 206, ${opacity * 0.3})`);

            ctx.fillStyle = gradient;
            ctx.beginPath();

            for (let i = 0; i < spikes * 2; i++) {
                const radius = i % 2 === 0 ? outerRadius : innerRadius;
                const angle = (i * Math.PI) / spikes - Math.PI / 2;
                const px = Math.cos(angle) * radius;
                const py = Math.sin(angle) * radius;

                if (i === 0) {
                    ctx.moveTo(px, py);
                } else {
                    ctx.lineTo(px, py);
                }
            }

            ctx.closePath();
            ctx.fill();

            // Glow effect
            ctx.shadowBlur = 20 + pulse * 30;
            ctx.shadowColor = `rgba(168, 85, 247, ${opacity})`;
            ctx.fill();

            ctx.restore();
        };

        const animate = (time: number) => {
            ctx.clearRect(0, 0, canvas.width, canvas.height);

            // Rotation effect
            const rotation = time * 0.0005;

            // Draw connecting lines
            for (let i = 0; i < starCount; i++) {
                const angle1 = (i * 2 * Math.PI) / starCount + rotation;
                const angle2 = ((i + 1) * 2 * Math.PI) / starCount + rotation;

                const x1 = centerX + Math.cos(angle1) * baseRadius;
                const y1 = centerY + Math.sin(angle1) * baseRadius;
                const x2 = centerX + Math.cos(angle2) * baseRadius;
                const y2 = centerY + Math.sin(angle2) * baseRadius;

                ctx.strokeStyle = 'rgba(168, 85, 247, 0.3)';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(x1, y1);
                ctx.lineTo(x2, y2);
                ctx.stroke();
            }

            // Draw stars with audio reactivity
            for (let i = 0; i < starCount; i++) {
                const angle = (i * 2 * Math.PI) / starCount + rotation;

                // Get audio amplitude for this star
                let amplitude = 0;
                if (audioData && isListening) {
                    const dataIndex = Math.floor((i / starCount) * audioData.length);
                    amplitude = audioData[dataIndex] / 255;
                }

                const pulse = Math.sin(time * 0.002 + i) * 0.2 + amplitude * 0.8;
                const radius = baseRadius + pulse * 30;

                const x = centerX + Math.cos(angle) * radius;
                const y = centerY + Math.sin(angle) * radius;

                drawStar(x, y, 8 + pulse * 5, 0.8 + pulse * 0.2, pulse);
            }

            // Draw center glow
            const centerGradient = ctx.createRadialGradient(
                centerX, centerY, 0,
                centerX, centerY, 60
            );
            centerGradient.addColorStop(0, 'rgba(168, 85, 247, 0.5)');
            centerGradient.addColorStop(1, 'rgba(168, 85, 247, 0)');

            ctx.fillStyle = centerGradient;
            ctx.beginPath();
            ctx.arc(centerX, centerY, 60, 0, Math.PI * 2);
            ctx.fill();

            animationRef.current = requestAnimationFrame(animate);
        };

        animate(0);

        return () => {
            if (animationRef.current) {
                cancelAnimationFrame(animationRef.current);
            }
        };
    }, [audioData, isListening]);

    return (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none z-0">
            <div className="relative">
                <canvas
                    ref={canvasRef}
                    width={400}
                    height={400}
                    className="opacity-80"
                />
                <div className="absolute inset-0 flex items-center justify-center">
                    <Crown
                        size={60}
                        className={`text-purple-500 transition-all duration-300 ${isListening ? 'animate-pulse scale-110' : 'scale-100'
                            }`}
                        strokeWidth={1.5}
                    />
                </div>
            </div>
        </div>
    );
};
