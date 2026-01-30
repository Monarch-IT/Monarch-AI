import { useEffect, useRef, useState } from 'react';
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import Webcam from 'react-webcam';
import { invoke } from '@tauri-apps/api/core';

interface HandTrackerProps {
    onGesture: (gesture: string) => void;
    onHandMove?: (x: number, y: number, proximity: number) => void;
    visible: boolean;
    mouseControl?: boolean;
}

export const HandTracker = ({ onGesture, onHandMove, visible, mouseControl = false }: HandTrackerProps) => {
    const webcamRef = useRef<Webcam>(null);
    const handLandmarkerRef = useRef<HandLandmarker | null>(null);
    const [isLoaded, setIsLoaded] = useState(false);
    const [hasCameraError, setHasCameraError] = useState(false);
    const [cameraErrorMessage, setCameraErrorMessage] = useState('');
    const lastGestureTime = useRef(0);
    const screenRes = useRef<{ w: number, h: number } | null>(null);
    const lastX = useRef(0);
    const smoothPos = useRef({ x: 0.5, y: 0.5 }); // Smoothing State

    // Stage 9 Gesture State
    const lastZ_index = useRef(0);
    const lastZ_middle = useRef(0);
    const rightSideDragStart = useRef<number | null>(null);
    const lastScrollY = useRef(0);
    const [isPhantomWindow, setIsPhantomWindow] = useState(false);

    // Drag State
    const isDraggingRef = useRef(false);

    useEffect(() => {
        setIsPhantomWindow(document.body.classList.contains('phantom-mode'));
        invoke<[number, number]>('get_screen_resolution').then(([w, h]) => {
            screenRes.current = { w, h };
        });
    }, []);

    useEffect(() => {
        const loadLandmarker = async () => {
            try {
                const vision = await FilesetResolver.forVisionTasks("/models");
                handLandmarkerRef.current = await HandLandmarker.createFromOptions(vision, {
                    baseOptions: {
                        modelAssetPath: `/models/hand_landmarker.task`,
                        delegate: "GPU"
                    },
                    runningMode: "VIDEO",
                    numHands: 2
                });
                setIsLoaded(true);
            } catch (e) {
                console.error("HandTracking Error: " + e);
            }
        };
        loadLandmarker();
    }, []);

    useEffect(() => {
        let animationFrameId: number;
        let lastTime = 0;
        const TARGET_FPS = 30; // Reduced to 30 for CPU/GPU efficiency, movement is still smoothed at 60fps
        const FPS_INTERVAL = 1000 / TARGET_FPS;

        const predict = (timestamp: number) => {
            if (timestamp - lastTime < FPS_INTERVAL) {
                animationFrameId = requestAnimationFrame(predict);
                return;
            }
            lastTime = timestamp;

            if (handLandmarkerRef.current && webcamRef.current?.video?.readyState === 4) {
                const video = webcamRef.current.video;
                const now = Date.now();
                const results = handLandmarkerRef.current.detectForVideo(video, now);

                if (results.landmarks.length > 0) {
                    let bestHand = results.landmarks[0];
                    let maxScaleSq = 0;
                    for (const hand of results.landmarks) {
                        const dx = hand[9].x - hand[0].x;
                        const dy = hand[9].y - hand[0].y;
                        const scaleSq = dx * dx + dy * dy;
                        if (scaleSq > maxScaleSq) { maxScaleSq = scaleSq; bestHand = hand; }
                    }

                    const lm = bestHand;
                    // --- MOUSE MOVEMENT (HYPER SENSITIVITY) ---
                    const sensitivity = 1.35; // 35% extra range to reach edges
                    const normalizedX = Math.max(0, Math.min(1, (1.5 - lm[9].x * 2) * sensitivity + 0.5 - sensitivity / 2));
                    const normalizedY = Math.max(0, Math.min(1, (lm[9].y * 2 - 0.5) * sensitivity + 0.5 - sensitivity / 2));
                    const proximity = maxScaleSq;

                    // Smoother mapping
                    const rawX = 1 - lm[9].x;
                    const rawY = lm[9].y;

                    // Basic bounds check
                    let targetX = Math.max(0, Math.min(1, (rawX - 0.25) * 2));
                    let targetY = Math.max(0, Math.min(1, (rawY - 0.25) * 2));

                    // --- EXPONENTIAL SMOOTHING (EMA) ---
                    // Lower = Smoother/Laggy. Higher = Responsive/Jittery.
                    // 0.2 is a good balance for "Cinematic" feel.
                    const smoothingFactor = mouseControl ? 0.15 : 0.8;

                    smoothPos.current.x += (targetX - smoothPos.current.x) * smoothingFactor;
                    smoothPos.current.y += (targetY - smoothPos.current.y) * smoothingFactor;

                    const finalX = smoothPos.current.x;
                    const finalY = smoothPos.current.y;

                    // Noise threshold: only emit if moved significantly
                    const dx = Math.abs(finalX - lastX.current);
                    if ((onHandMove && dx > 0.002) || now - lastGestureTime.current > 500) {
                        onHandMove?.(finalX, finalY, proximity);
                        lastX.current = finalX;
                    }

                    // --- GESTURE ABSOLUTE ENGINE (Always Active) ---
                    const thumbTip = lm[4];
                    const indexTip = lm[8];
                    const indexPip = lm[6];
                    const indexMcp = lm[5];
                    const middleTip = lm[12];
                    const middlePip = lm[10];
                    const ringTip = lm[16];
                    const ringPip = lm[14];
                    const pinkyTip = lm[20];
                    const pinkyPip = lm[18];

                    // 0. OPEN PALM / CLOSED FIST DETECTION
                    // Check if all fingers except thumb are extended
                    const isIndexExtended = indexTip.y < indexPip.y;
                    const isMiddleExtended = middleTip.y < middlePip.y;
                    const isRingExtended = ringTip.y < ringPip.y;
                    const isPinkyExtended = pinkyTip.y < pinkyPip.y;

                    const extendedCount = (isIndexExtended ? 1 : 0) +
                        (isMiddleExtended ? 1 : 0) +
                        (isRingExtended ? 1 : 0) +
                        (isPinkyExtended ? 1 : 0);

                    if (extendedCount >= 3 && now - lastGestureTime.current > 100) {
                        onGesture('OPEN_PALM');
                    } else if (extendedCount === 0 && now - lastGestureTime.current > 100) {
                        onGesture('CLOSED_FIST');
                    }

                    // 1. THUMB FLEX (Bend thumb toward palm) -> Left Click HOLD (Drag)
                    // Detect when thumb tip gets close to index base (MCP)
                    const thumbToIndexDist = Math.sqrt(
                        Math.pow(thumbTip.x - indexMcp.x, 2) +
                        Math.pow(thumbTip.y - indexMcp.y, 2)
                    );
                    const isThumbFlexed = thumbToIndexDist < 0.08; // Threshold for "closed" thumb

                    if (isThumbFlexed) {
                        if (!isDraggingRef.current) {
                            // Start Drag (Mouse Down)
                            if (mouseControl) invoke('mouse_down', { button: 'left' });
                            onGesture('THUMB_CLICK_DOWN'); // Signal start
                            isDraggingRef.current = true;
                        }
                    } else {
                        if (isDraggingRef.current) {
                            // End Drag (Mouse Up)
                            if (mouseControl) invoke('mouse_up', { button: 'left' });
                            onGesture('THUMB_CLICK_UP'); // Signal end
                            isDraggingRef.current = false;
                            lastGestureTime.current = now; // Prevent double trigger
                        }
                    }

                    // 2. Index Poke (Air Tap) -> Gesture Event (for VoxelEditor/Keyboard)
                    const indexVelocityZ = indexTip.z - lastZ_index.current;
                    if (indexVelocityZ < -0.05 && now - lastGestureTime.current > 200) {
                        onGesture('INDEX_POKE');
                        // No mouse click here - use thumb flex for clicks
                        lastGestureTime.current = now;
                    }
                    lastZ_index.current = indexTip.z;

                    // 3. Middle Poke -> Gesture Event + Optional Right Click
                    const middleVelocityZ = middleTip.z - lastZ_middle.current;
                    if (middleVelocityZ < -0.05) {
                        if (!rightSideDragStart.current) {
                            rightSideDragStart.current = now;
                            onGesture('MIDDLE_POKE');
                            if (mouseControl) invoke('mouse_click', { button: 'right' });
                        }
                    } else if (middleTip.z > -0.02) {
                        rightSideDragStart.current = null;
                    }
                    lastZ_middle.current = middleTip.z;

                    // Mouse Control Block (Only when enabled)
                    if (mouseControl && screenRes.current) {
                        const screenX = Math.round(finalX * screenRes.current.w);
                        const screenY = Math.round(finalY * screenRes.current.h);
                        invoke('mouse_move', { x: screenX, y: screenY });

                        // Scroll (Two Finger Vertical Flow)
                        const isBothUp = indexTip.y < indexPip.y && middleTip.y < middlePip.y;
                        if (isBothUp) {
                            const currentY = (indexTip.y + middleTip.y) / 2;
                            const dy = currentY - lastScrollY.current;
                            if (Math.abs(dy) > 0.01) {
                                invoke('mouse_scroll', { delta: dy > 0 ? -3 : 3 });
                                lastScrollY.current = currentY;
                            }
                        } else {
                            lastScrollY.current = (indexTip.y + middleTip.y) / 2;
                        }

                        // Window Switch Sweep
                        if (Math.abs(finalX - lastX.current) > 0.3) {
                            if (now - lastGestureTime.current > 800) {
                                invoke('window_switch');
                                onGesture('SWEEP');
                                lastGestureTime.current = now;
                            }
                        }
                        lastX.current = finalX;
                    }
                }
            }
            animationFrameId = requestAnimationFrame(predict);
        };

        if (isLoaded) animationFrameId = requestAnimationFrame(predict);
        return () => cancelAnimationFrame(animationFrameId);
    }, [isLoaded, onGesture, onHandMove, mouseControl]);

    return (
        <div className={`fixed bottom-6 left-6 z-50 transition-all duration-700 ${visible ? 'opacity-100 scale-100' : 'opacity-0 scale-95 pointer-events-none'}`}>
            {/* Windowed Frame for Phantom Mode */}
            <div className={`relative rounded-3xl overflow-hidden border-2 shadow-2xl backdrop-blur-3xl transition-colors duration-500 ${isPhantomWindow ? 'border-purple-500/50 bg-black/60' : 'border-white/10 bg-black/20'}`} style={{ width: 220, height: 165 }}>
                {/* Custom Title Bar for Window Effect */}
                {isPhantomWindow && (
                    <div className="absolute top-0 left-0 right-0 h-6 bg-purple-500/20 backdrop-blur-md flex items-center justify-between px-3 border-b border-purple-500/30 z-10">
                        <div className="flex items-center gap-1.5">
                            <div className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-pulse" />
                            <span className="text-[8px] font-bold text-purple-200 uppercase tracking-widest">Monarch Vision</span>
                        </div>
                        <div className="flex gap-1">
                            <div className="w-2 h-0.5 bg-purple-400/50" />
                            <div className="w-1.5 h-1.5 border border-purple-400/50" />
                        </div>
                    </div>
                )}

                <div className="absolute inset-0 flex items-center justify-center">
                    {!isLoaded && !hasCameraError && (
                        <div className="flex flex-col items-center gap-2">
                            <div className="w-6 h-6 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
                            <span className="text-[8px] text-purple-300 font-mono">NEURAL BOOT...</span>
                        </div>
                    )}
                    {hasCameraError && (
                        <div className="px-3 text-center">
                            <p className="text-[10px] text-red-400 font-bold uppercase">Sensor Error</p>
                        </div>
                    )}
                </div>

                <Webcam
                    ref={webcamRef}
                    audio={false}
                    onUserMediaError={() => setHasCameraError(true)}
                    videoConstraints={{ width: 320, height: 240, facingMode: "user" }}
                    className={`w-full h-full object-cover transition-opacity duration-1000 ${isLoaded ? 'opacity-70' : 'opacity-0'}`}
                    mirrored={true}
                />

                {/* Tracking Overlay (Points) */}
                <div className="absolute inset-0 pointer-events-none">
                    <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
                    <div className="absolute top-1/2 left-0 right-0 h-px bg-purple-500/10" />
                    <div className="absolute left-1/2 top-0 bottom-0 w-px bg-purple-500/10" />
                    {/* Scanline */}
                    <div className="absolute inset-0 bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.1)_50%)] bg-[length:100%_4px] animate-scan-fast animate-pulse" />
                </div>
            </div>
        </div>
    );
};
