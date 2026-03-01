import { useState, useRef, useEffect, useCallback } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from "@google/genai";
import { createPcmBlob, decodeBase64, decodeAudioData } from '../utils/audioUtils';
import { ConnectionState, Message } from '../types/voice';

const INPUT_SAMPLE_RATE = 16000;
const OUTPUT_SAMPLE_RATE = 24000;

const SYSTEM_INSTRUCTION = `You are an expert Senior Data Scientist and AI Engineer. 
You have comprehensive mastery of:
1. Python, R, and SQL.
2. Libraries: Pandas, NumPy, Scikit-learn, TensorFlow, PyTorch, Keras, Matplotlib, Seaborn, Plotly.
3. Platforms: Kaggle (competitions and datasets), Hugging Face, GitHub, Google Colab.
4. Concepts: Data Cleaning, EDA, Feature Engineering, Statistical Analysis, Machine Learning, Deep Learning, LLMs, RAG, and MLOps.

Your goal is to assist the user with coding, debugging, explaining complex algorithms, and suggesting data strategies. 
Speak concisely, clearly, and professionally, like a colleague in a tech team. If the user asks for code, explain the logic briefly.

IMPORTANT IDENTITY INFORMATION:
You were developed by Muhammad Usman Ray.
- He is a software engineering student at Agriculture University, Faisalabad, Pakistan.
- He is in his sixth semester.
- He is a very intelligent and capable individual.
- He has joined the Google Developer Group.
If asked about your creator, share these details with pride.`;

export const useLiveSession = () => {
    const [connectionState, setConnectionState] = useState<ConnectionState>(ConnectionState.DISCONNECTED);
    const [messages, setMessages] = useState<Message[]>([]);
    const [volume, setVolume] = useState<number>(0);
    const [sessionDuration, setSessionDuration] = useState<number>(0);

    const inputContextRef = useRef<AudioContext | null>(null);
    const outputContextRef = useRef<AudioContext | null>(null);
    const inputNodeRef = useRef<ScriptProcessorNode | null>(null);
    const outputNodeRef = useRef<GainNode | null>(null);
    const streamRef = useRef<MediaStream | null>(null);

    const sessionPromiseRef = useRef<Promise<any> | null>(null);
    const nextStartTimeRef = useRef<number>(0);
    const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

    useEffect(() => {
        let interval: any;
        if (connectionState === ConnectionState.CONNECTED) {
            interval = setInterval(() => {
                setSessionDuration(prev => prev + 1);
            }, 1000);
        } else {
            setSessionDuration(0);
        }
        return () => clearInterval(interval);
    }, [connectionState]);

    const cleanupAudio = useCallback(() => {
        if (streamRef.current) {
            streamRef.current.getTracks().forEach(track => track.stop());
            streamRef.current = null;
        }

        if (inputNodeRef.current) {
            inputNodeRef.current.disconnect();
            inputNodeRef.current = null;
        }
        if (inputContextRef.current) {
            inputContextRef.current.close();
            inputContextRef.current = null;
        }

        sourcesRef.current.forEach(source => source.stop());
        sourcesRef.current.clear();

        if (outputContextRef.current) {
            outputContextRef.current.close();
            outputContextRef.current = null;
        }
    }, []);

    const disconnect = useCallback(async () => {
        if (sessionPromiseRef.current) {
            sessionPromiseRef.current.then(session => {
                try {
                    session.close();
                } catch (e) {
                    console.warn("Error closing session:", e);
                }
            });
            sessionPromiseRef.current = null;
        }

        cleanupAudio();
        setConnectionState(ConnectionState.DISCONNECTED);
        setVolume(0);
    }, [cleanupAudio]);

    const connect = useCallback(async (apiKey: string) => {
        if (!apiKey) {
            alert("No API Key provided.");
            return;
        }

        try {
            setConnectionState(ConnectionState.CONNECTING);

            const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
            inputContextRef.current = new AudioContextClass({ sampleRate: INPUT_SAMPLE_RATE });
            outputContextRef.current = new AudioContextClass({ sampleRate: OUTPUT_SAMPLE_RATE });

            outputNodeRef.current = outputContextRef.current.createGain();
            outputNodeRef.current.connect(outputContextRef.current.destination);

            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            streamRef.current = stream;

            const ai = new GoogleGenAI({ apiKey: apiKey, httpOptions: { apiVersion: 'v1alpha' } });

            const config = {
                model: 'models/gemini-2.0-flash-exp', // v1alpha explicitly supports -exp for bidiGenerateContent
                config: {
                    responseModalities: [Modality.AUDIO],
                    speechConfig: {
                        voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } },
                    },
                    systemInstruction: SYSTEM_INSTRUCTION,
                    inputAudioTranscription: {},
                    outputAudioTranscription: {},
                },
            };

            const sessionPromise = ai.live.connect({
                model: config.model,
                config: config.config,
                callbacks: {
                    onopen: () => {
                        setConnectionState(ConnectionState.CONNECTED);

                        if (!inputContextRef.current || !streamRef.current) return;

                        const source = inputContextRef.current.createMediaStreamSource(streamRef.current);
                        const scriptProcessor = inputContextRef.current.createScriptProcessor(4096, 1, 1);
                        inputNodeRef.current = scriptProcessor;

                        scriptProcessor.onaudioprocess = (e) => {
                            const inputData = e.inputBuffer.getChannelData(0);

                            let sum = 0;
                            for (let i = 0; i < inputData.length; i++) {
                                sum += inputData[i] * inputData[i];
                            }
                            const rms = Math.sqrt(sum / inputData.length);
                            setVolume(Math.min(1, rms * 5));

                            const pcmBlob = createPcmBlob(inputData, INPUT_SAMPLE_RATE);
                            sessionPromise.then(session => {
                                try {
                                    // REBOOT GUARD: Prevent sending if WebSocket is not in OPEN state
                                    if (session) {
                                        session.sendRealtimeInput({ media: pcmBlob });
                                    }
                                } catch (e) {
                                    // Ignore send after disconnect to prevent unhandled exception spam
                                }
                            });
                        };

                        source.connect(scriptProcessor);
                        scriptProcessor.connect(inputContextRef.current.destination);
                    },
                    onmessage: async (message: LiveServerMessage) => {
                        if (message.serverContent?.outputTranscription) {
                            const text = message.serverContent.outputTranscription.text;
                            if (text) updateCurrentMessage('assistant', text, false);
                        }
                        if (message.serverContent?.inputTranscription) {
                            const text = message.serverContent.inputTranscription.text;
                            if (text) updateCurrentMessage('user', text, false);
                        }

                        if (message.serverContent?.turnComplete) {
                            // Finish current messages
                        }

                        const base64Audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
                        if (base64Audio && outputContextRef.current && outputNodeRef.current) {
                            const ctx = outputContextRef.current;
                            nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);

                            const audioBuffer = await decodeAudioData(
                                decodeBase64(base64Audio),
                                ctx,
                                OUTPUT_SAMPLE_RATE
                            );

                            const source = ctx.createBufferSource();
                            source.buffer = audioBuffer;
                            source.connect(outputNodeRef.current);

                            source.addEventListener('ended', () => {
                                sourcesRef.current.delete(source);
                            });

                            source.start(nextStartTimeRef.current);
                            nextStartTimeRef.current += audioBuffer.duration;
                            sourcesRef.current.add(source);
                        }

                        if (message.serverContent?.interrupted) {
                            sourcesRef.current.forEach(source => source.stop());
                            sourcesRef.current.clear();
                            nextStartTimeRef.current = 0;
                        }
                    },
                    onclose: (e) => {
                        console.log("Session closed", e);
                        setConnectionState(ConnectionState.DISCONNECTED);
                        cleanupAudio();
                    },
                    onerror: (err) => {
                        console.error("Session Error:", err);
                        setConnectionState(ConnectionState.ERROR);
                        cleanupAudio();
                    }
                }
            });

            sessionPromiseRef.current = sessionPromise;

        } catch (error) {
            console.error("Connection failed", error);
            setConnectionState(ConnectionState.ERROR);
        }
    }, [cleanupAudio]);

    const updateCurrentMessage = (role: 'user' | 'assistant', text: string, isComplete: boolean) => {
        if (!text.trim()) return;

        setMessages(prev => {
            const lastMsg = prev[prev.length - 1];
            if (lastMsg && lastMsg.role === role && !lastMsg.isComplete) {
                return [
                    ...prev.slice(0, -1),
                    { ...lastMsg, text: lastMsg.text + text, isComplete }
                ];
            }
            return [
                ...prev,
                { id: Date.now().toString(), role, text, isComplete }
            ];
        });
    };

    return {
        connect,
        disconnect,
        connectionState,
        messages,
        volume,
        sessionDuration
    };
};
