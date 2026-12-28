import { useState, useRef, useEffect, useCallback } from 'react';

export function useAudioVisualizer(numBars: number = 16) {
  const [audioLevels, setAudioLevels] = useState<number[]>(() => new Array(numBars).fill(8));
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const animFrameRef = useRef<number | null>(null);

  const stopVisualization = useCallback(() => {
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (sourceRef.current) {
      sourceRef.current.disconnect();
      sourceRef.current = null;
    }
    if (analyserRef.current) {
      analyserRef.current.disconnect();
      analyserRef.current = null;
    }
    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    setAudioLevels(new Array(numBars).fill(8));
  }, [numBars]);

  const startVisualization = useCallback((stream: MediaStream) => {
    stopVisualization();

    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) return;

      const audioCtx = new AudioContextClass();
      audioContextRef.current = audioCtx;

      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.75;
      analyserRef.current = analyser;

      const source = audioCtx.createMediaStreamSource(stream);
      source.connect(analyser);
      sourceRef.current = source;

      const bufferLength = analyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);

      const updateBars = () => {
        if (!analyserRef.current) return;
        analyserRef.current.getByteFrequencyData(dataArray);

        // Group frequency bins into numBars
        const bars: number[] = [];
        const step = Math.max(1, Math.floor(bufferLength / numBars));
        for (let i = 0; i < numBars; i++) {
          let sum = 0;
          let count = 0;
          for (let j = i * step; j < (i + 1) * step && j < bufferLength; j++) {
            sum += dataArray[j];
            count++;
          }
          const avg = count > 0 ? sum / count : 0;
          // Scale avg (0-255) to bar height (8px to 56px)
          const scaled = Math.min(56, Math.max(8, Math.round((avg / 255) * 56)));
          bars.push(scaled);
        }

        setAudioLevels(bars);
        animFrameRef.current = requestAnimationFrame(updateBars);
      };

      updateBars();
    } catch (err) {
      console.warn('Web Audio API visualization not available:', err);
    }
  }, [numBars, stopVisualization]);

  useEffect(() => {
    return () => {
      stopVisualization();
    };
  }, [stopVisualization]);

  return {
    audioLevels,
    startVisualization,
    stopVisualization,
  };
}
