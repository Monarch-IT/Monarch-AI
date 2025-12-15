import { useEffect, useRef, useState } from 'react';
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import Webcam from 'react-webcam';

interface HandTrackerProps {
    onGesture: (gesture: string) => void;
    onHandMove?: (x: number, y: number) => void;
}

export const HandTracker = ({ onGesture, onHandMove }: HandTrackerProps) => {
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
                    numHands: 1
                });
                console.log('HandLandmarker loaded');
                setIsLoaded(true);
            } catch (e) {
                alert("HandTracking Error: " + e);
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
                    // Landmarks: 0=Wrist, 9=MiddleFingerMcp
                    const lm = results.landmarks[0];

                    // --- POSITION TRAKCING ---
                    // Helper to flip X (mirror effect) because webcam is mirrored
                    const normalizedX = 1 - lm[9].x;
                    const normalizedY = lm[9].y;

                    if (onHandMove) {
                        onHandMove(normalizedX, normalizedY);
                    }
                    // -------------------------

                    // Check if hand is open (Tips significantly above wrist y-axis, assuming upright hand)
                    // Note: MediaPipe Y is normalized 0-1 (Top-Bottom). So Tip Y < Wrist Y means "Up".

                    const isFingersExtended =
                        lm[8].y < lm[5].y && // Index
                        lm[12].y < lm[9].y && // Middle
                        lm[16].y < lm[13].y && // Ring
                        lm[20].y < lm[17].y;  // Pinky

                    const currentTime = Date.now();
                    if (currentTime - lastGestureTime.current > 1000) { // 1 sec cooldown
                        if (isFingersExtended) {
                            onGesture('OPEN_PALM'); // Maps to WAKE
                            lastGestureTime.current = currentTime;
                        } else {
                            // Check for Fist (All tips below/near knuckles)
                            const isFist =
                                lm[8].y > lm[6].y &&
                                lm[12].y > lm[10].y &&
                                lm[16].y > lm[14].y &&
                                lm[20].y > lm[18].y;

                            if (isFist) {
                                onGesture('CLOSED_FIST'); // Maps to SLEEP/CLOSE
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
        <div className="fixed bottom-4 left-4 z-50 opacity-100 w-32 h-24 rounded-lg overflow-hidden border border-white/20 pointer-events-none">
            {/* Hidden webcam unless debug needed */}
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
