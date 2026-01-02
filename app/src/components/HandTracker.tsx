import { useEffect, useRef, useState } from 'react';
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import Webcam from 'react-webcam';

interface HandTrackerProps {
    onGesture: (gesture: string) => void;
    onHandMove?: (x: number, y: number) => void;
    visible: boolean;
}

export const HandTracker = ({ onGesture, onHandMove, visible }: HandTrackerProps) => {
    const webcamRef = useRef<Webcam>(null);
    const handLandmarkerRef = useRef<HandLandmarker | null>(null);
    const [isLoaded, setIsLoaded] = useState(false);
    const [hasCameraError, setHasCameraError] = useState(false);
    const [cameraErrorMessage, setCameraErrorMessage] = useState('');
    const lastGestureTime = useRef(0);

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

        const predict = () => {
            if (
                handLandmarkerRef.current &&
                webcamRef.current &&
                webcamRef.current.video &&
                webcamRef.current.video.readyState === 4
            ) {
                const video = webcamRef.current.video;
                const now = Date.now();

                // Detect hands
                const results = handLandmarkerRef.current.detectForVideo(video, now);

                if (results.landmarks.length > 0) {
                    // AIM-To-Primary: Pick the "largest" hand (closest to camera)
                    // Heuristic: Distance between Wrist (0) and Middle Finger MCP (9)
                    let bestHand = results.landmarks[0];
                    let maxScale = 0;

                    for (const hand of results.landmarks) {
                        // Calculate scale (distance in normalized coords)
                        const dx = hand[9].x - hand[0].x;
                        const dy = hand[9].y - hand[0].y;
                        const scale = Math.sqrt(dx * dx + dy * dy);

                        if (scale > maxScale) {
                            maxScale = scale;
                            bestHand = hand;
                        }
                    }

                    // Use the best hand
                    const lm = bestHand;

                    // --- POSITION TRACKING ---
                    // Flip X for mirror effect
                    const normalizedX = 1 - lm[9].x;
                    const normalizedY = lm[9].y;

                    if (onHandMove) {
                        onHandMove(normalizedX, normalizedY);
                    }

                    // --- GESTURE RECOGNITION ---
                    const isFingersExtended =
                        lm[8].y < lm[5].y && // Index
                        lm[12].y < lm[9].y && // Middle
                        lm[16].y < lm[13].y && // Ring
                        lm[20].y < lm[17].y;  // Pinky

                    const currentTime = Date.now();
                    if (currentTime - lastGestureTime.current > 1000) {
                        if (isFingersExtended) {
                            onGesture('OPEN_PALM');
                            lastGestureTime.current = currentTime;
                        } else {
                            // Check for Fist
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
            predict();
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
