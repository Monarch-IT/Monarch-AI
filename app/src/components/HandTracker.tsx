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
    const sweepStartTime = useRef(0);

    useEffect(() => {
        invoke<[number, number]>('get_screen_resolution').then(([w, h]) => {
            screenRes.current = { w, h };
        });
    }, []);

    useEffect(() => {
        const loadLandmarker = async () => {
            try {
                const vision = await FilesetResolver.forVisionTasks(
                    "/models"
                );

                handLandmarkerRef.current = await HandLandmarker.createFromOptions(vision, {
                    baseOptions: {
                        modelAssetPath: `/models/hand_landmarker.task`,
                        delegate: "GPU"
                    },
                    runningMode: "VIDEO",
                    numHands: 2 // Allow scanning 2 hands to pick best
                });
                console.log('HandLandmarker loaded');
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
        const TARGET_FPS = 30;
        const FPS_INTERVAL = 1000 / TARGET_FPS;

        const predict = (timestamp: number) => {
            if (timestamp - lastTime < FPS_INTERVAL) {
                animationFrameId = requestAnimationFrame(predict);
                return;
            }
            lastTime = timestamp;

            if (
                handLandmarkerRef.current &&
                webcamRef.current &&
                webcamRef.current.video &&
                webcamRef.current.video.readyState === 4
            ) {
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
                        if (scaleSq > maxScaleSq) {
                            maxScaleSq = scaleSq;
                            bestHand = hand;
                        }
                    }

                    const lm = bestHand;
                    const normalizedX = 1 - lm[9].x;
                    const normalizedY = lm[9].y;
                    const proximity = maxScaleSq;

                    if (onHandMove) onHandMove(normalizedX, normalizedY, proximity);

                    // --- MOUSE CONTROL ---
                    if (mouseControl && screenRes.current) {
                        const screenX = Math.round(normalizedX * screenRes.current.w);
                        const screenY = Math.round(normalizedY * screenRes.current.h);
                        invoke('mouse_move', { x: screenX, y: screenY });

                        // Pinch Detection (Index tip to Thumb tip)
                        const dx = lm[8].x - lm[4].x;
                        const dy = lm[8].y - lm[4].y;
                        const pinDistSq = dx * dx + dy * dy;
                        if (pinDistSq < 0.002) { // Threshold for pinch
                            const now = Date.now();
                            if (now - lastGestureTime.current > 300) {
                                invoke('mouse_click', { button: 'left' });
                                onGesture('PINCH');
                                lastGestureTime.current = now;
                            }
                        }

                        // Sweep Detection
                        const dx_sweep = normalizedX - lastX.current;
                        if (Math.abs(dx_sweep) > 0.15) { // Rapid movement
                            invoke('window_switch');
                            onGesture('SWEEP');
                            lastGestureTime.current = Date.now();
                        }
                        lastX.current = normalizedX;
                    }

                    // --- GESTURE RECOGNITION ---
                    const currentTime = Date.now();
                    if (currentTime - lastGestureTime.current > 500) {
                        const isFingersExtended =
                            lm[8].y < lm[5].y &&
                            lm[12].y < lm[9].y &&
                            lm[16].y < lm[13].y &&
                            lm[20].y < lm[17].y;

                        if (isFingersExtended) {
                            onGesture('OPEN_PALM');
                            lastGestureTime.current = currentTime;
                        } else {
                            const isFist =
                                lm[8].y > lm[6].y &&
                                lm[12].y > lm[10].y &&
                                lm[16].y > lm[14].y &&
                                lm[20].y > lm[18].y;

                            if (isFist) {
                                onGesture('CLOSED_FIST');
                                lastGestureTime.current = currentTime;
                            }
                        }
                    }
                }
            }
            animationFrameId = requestAnimationFrame(predict);
        };

        if (isLoaded) {
            animationFrameId = requestAnimationFrame(predict);
        }

        return () => {
            cancelAnimationFrame(animationFrameId);
        };
    }, [isLoaded, onGesture, onHandMove]);

    return (
        <div className={`fixed bottom-6 left-6 z-50 w-48 h-36 rounded-2xl overflow-hidden border-2 border-white/20 shadow-2xl pointer-events-none transition-all duration-700 ${visible ? 'opacity-100 scale-100' : 'opacity-0 scale-90'}`}>
            <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                {hasCameraError ? (
                    <div className="px-3 text-center">
                        <p className="text-[10px] text-red-400 font-bold uppercase tracking-tighter">Camera Error</p>
                        <p className="text-[8px] text-gray-500 mt-1 line-clamp-2">{cameraErrorMessage}</p>
                    </div>
                ) : !isLoaded && (
                    <div className="w-4 h-4 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
                )}
            </div>
            <Webcam
                ref={webcamRef}
                audio={false}
                width={192}
                height={144}
                onUserMediaError={(err) => {
                    console.error("Camera Access Error:", err);
                    setHasCameraError(true);
                    setCameraErrorMessage(err.toString());
                }}
                screenshotFormat="image/jpeg"
                videoConstraints={{
                    width: 192,
                    height: 144,
                    facingMode: "user"
                }}
                className="w-full h-full object-cover"
            />
            {/* Holographic scanning effect */}
            <div className="absolute inset-0 pointer-events-none bg-gradient-to-b from-transparent via-purple-500/10 to-transparent h-1/2 animate-scan" />
        </div>
    );
};
