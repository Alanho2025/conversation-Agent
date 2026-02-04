import { useState, useRef, useCallback, useEffect } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { decode, encode, decodeAudioData, float32ToInt16 } from '../utils/audio-utils';
import { ConnectionState, ChatMessage } from '../types';

interface UseLiveAPIProps {
  systemInstruction: string;
}

export function useLiveAPI({ systemInstruction }: UseLiveAPIProps) {
  const [connectionState, setConnectionState] = useState<ConnectionState>('disconnected');
  const [volume, setVolume] = useState(0);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  
  // Audio Contexts and Nodes
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const inputSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const outputNodeRef = useRef<GainNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  
  // API and Session
  const clientRef = useRef<GoogleGenAI | null>(null);
  const sessionRef = useRef<any>(null);
  
  // Audio Queue Management
  const nextStartTimeRef = useRef<number>(0);
  const audioSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  
  // Visualizer
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animationFrameRef = useRef<number>(0);

  // Transcript state tracking
  const currentUserTextRef = useRef('');
  const currentModelTextRef = useRef('');

  // Mount tracking
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => { isMountedRef.current = false; };
  }, []);

  const disconnect = useCallback(() => {
    if (sessionRef.current) {
        sessionRef.current = null; 
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    inputSourceRef.current?.disconnect();
    processorRef.current?.disconnect();
    outputNodeRef.current?.disconnect();
    
    inputAudioContextRef.current?.close();
    outputAudioContextRef.current?.close();
    inputAudioContextRef.current = null;
    outputAudioContextRef.current = null;

    if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
    }
    
    if (isMountedRef.current) {
        setConnectionState('disconnected');
        setVolume(0);
    }
  }, []);

  const connect = useCallback(async () => {
    try {
      setConnectionState('connecting');
      setMessages([]); // Clear chat on new connection
      currentUserTextRef.current = '';
      currentModelTextRef.current = '';

      if (!process.env.API_KEY) throw new Error("API Key is missing.");
      clientRef.current = new GoogleGenAI({ apiKey: process.env.API_KEY });

      inputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      
      await inputAudioContextRef.current.resume();
      await outputAudioContextRef.current.resume();

      outputNodeRef.current = outputAudioContextRef.current.createGain();
      outputNodeRef.current.connect(outputAudioContextRef.current.destination);
      
      analyserRef.current = outputAudioContextRef.current.createAnalyser();
      analyserRef.current.fftSize = 256;
      outputNodeRef.current.connect(analyserRef.current);

      const updateVolume = () => {
        if (analyserRef.current) {
            const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount);
            analyserRef.current.getByteFrequencyData(dataArray);
            const average = dataArray.reduce((a, b) => a + b) / dataArray.length;
            setVolume(average);
        }
        animationFrameRef.current = requestAnimationFrame(updateVolume);
      };
      updateVolume();

      streamRef.current = await navigator.mediaDevices.getUserMedia({ 
        audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true
        } 
      });
      
      if (!isMountedRef.current || !inputAudioContextRef.current) {
          streamRef.current.getTracks().forEach(t => t.stop());
          return;
      }

      const sessionPromise = clientRef.current.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-12-2025',
        config: {
            responseModalities: [Modality.AUDIO],
            // Enable both input and output transcription
            inputAudioTranscription: { model: "gemini-2.5-flash-native-audio-preview-12-2025" }, 
            outputAudioTranscription: { model: "gemini-2.5-flash-native-audio-preview-12-2025" },
            speechConfig: {
                voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } }
            },
            systemInstruction: systemInstruction,
        },
        callbacks: {
            onopen: () => {
                if (!isMountedRef.current) return;
                setConnectionState('connected');
                
                if (!inputAudioContextRef.current || !streamRef.current) return;
                const source = inputAudioContextRef.current.createMediaStreamSource(streamRef.current);
                inputSourceRef.current = source;
                const processor = inputAudioContextRef.current.createScriptProcessor(4096, 1, 1);
                processorRef.current = processor;

                processor.onaudioprocess = (e) => {
                    if (!sessionRef.current) return;
                    const inputData = e.inputBuffer.getChannelData(0);
                    const pcmInt16 = float32ToInt16(inputData);
                    const pcmUint8 = new Uint8Array(pcmInt16.buffer);
                    const base64Data = encode(pcmUint8);
                    
                    sessionPromise.then(session => {
                        if (sessionRef.current) {
                            session.sendRealtimeInput({
                                media: { mimeType: 'audio/pcm;rate=16000', data: base64Data }
                            });
                        }
                    });
                };
                source.connect(processor);
                processor.connect(inputAudioContextRef.current.destination);
            },
            onmessage: async (message: LiveServerMessage) => {
                 // 1. Handle Audio Output
                 const base64Audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
                 if (base64Audio && outputAudioContextRef.current && outputNodeRef.current) {
                    try {
                        const ctx = outputAudioContextRef.current;
                        const audioBuffer = await decodeAudioData(decode(base64Audio), ctx, 24000, 1);
                        nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);
                        const source = ctx.createBufferSource();
                        source.buffer = audioBuffer;
                        source.connect(outputNodeRef.current);
                        source.start(nextStartTimeRef.current);
                        nextStartTimeRef.current += audioBuffer.duration;
                        audioSourcesRef.current.add(source);
                        source.onended = () => audioSourcesRef.current.delete(source);
                    } catch (err) {
                        console.error("Error decoding audio:", err);
                    }
                 }

                 // 2. Handle Transcription (User & Model)
                 const serverContent = message.serverContent;
                 if (serverContent) {
                    // Accumulate User Transcription
                    if (serverContent.inputTranscription) {
                        const text = serverContent.inputTranscription.text;
                        if (text) {
                            currentUserTextRef.current += text;
                            // Update or add pending user message
                            setMessages(prev => {
                                const last = prev[prev.length - 1];
                                if (last && last.role === 'user' && !last.isFinal) {
                                    return [...prev.slice(0, -1), { ...last, text: currentUserTextRef.current }];
                                } else {
                                    return [...prev, { id: Date.now().toString(), role: 'user', text: currentUserTextRef.current, isFinal: false, timestamp: Date.now() }];
                                }
                            });
                        }
                    }

                    // Accumulate Model Transcription
                    if (serverContent.outputTranscription) {
                         const text = serverContent.outputTranscription.text;
                         if (text) {
                            currentModelTextRef.current += text;
                            setMessages(prev => {
                                const last = prev[prev.length - 1];
                                if (last && last.role === 'assistant' && !last.isFinal) {
                                    return [...prev.slice(0, -1), { ...last, text: currentModelTextRef.current }];
                                } else {
                                    return [...prev, { id: Date.now().toString(), role: 'assistant', text: currentModelTextRef.current, isFinal: false, timestamp: Date.now() }];
                                }
                            });
                         }
                    }

                    // Handle Turn Complete (Finalize messages)
                    if (serverContent.turnComplete) {
                        setMessages(prev => prev.map(m => ({ ...m, isFinal: true })));
                        currentUserTextRef.current = '';
                        currentModelTextRef.current = '';
                    }

                    // Handle Interruption
                    if (serverContent.interrupted) {
                        audioSourcesRef.current.forEach(src => { try { src.stop(); } catch(e) {} });
                        audioSourcesRef.current.clear();
                        nextStartTimeRef.current = 0;
                        // Mark current model message as interrupted/final
                        setMessages(prev => prev.map(m => m.role === 'assistant' && !m.isFinal ? { ...m, isFinal: true, text: m.text + ' [Interrupted]' } : m));
                        currentModelTextRef.current = '';
                    }
                 }
            },
            onclose: () => {
                if (isMountedRef.current) setConnectionState('disconnected');
            },
            onerror: (err) => {
                console.error("Live API Error:", err);
                if (isMountedRef.current) {
                    setConnectionState('error');
                    disconnect();
                }
            }
        }
      });
      sessionRef.current = sessionPromise;
    } catch (error) {
      console.error("Connection failed:", error);
      if (isMountedRef.current) {
          setConnectionState('error');
          disconnect();
      }
    }
  }, [systemInstruction, disconnect]);

  useEffect(() => {
      return () => { disconnect(); };
  }, [disconnect]);

  return { connect, disconnect, connectionState, volume, messages };
}