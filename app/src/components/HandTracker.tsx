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
        <div className={`fixed bottom-4 left-4 z-50 w-32 h-24 rounded-lg overflow-hidden border border-white/20 pointer-events-none transition-opacity duration-500 ${visible ? 'opacity-100' : 'opacity-0'}`}>
            <Webcam
                ref={webcamRef}
                audio={false}
                width={128}
                height={96}
                screenshotFormat="image/jpeg"
                videoConstraints={{
                    width: 128,
                    height: 96,
                    facingMode: "user"
                }}
            />
        </div>
    );
};
