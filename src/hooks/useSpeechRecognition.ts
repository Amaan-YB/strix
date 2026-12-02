/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { speechService, SpeechStatus } from '../services/speechService';

interface UseSpeechRecognitionOptions {
  onFinalTranscript?: (transcript: string) => void;
  continuous?: boolean;
}

export function useSpeechRecognition({
  onFinalTranscript,
  continuous = true,
}: UseSpeechRecognitionOptions = {}) {
  const [isSupported, setIsSupported] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [status, setStatus] = useState<SpeechStatus>('idle');
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<any>(null);
  const isManualEnabledRef = useRef(false); // User's manual ON/OFF state
  const isSystemPausedRef = useRef(false); // Paused due to bot thinking, move processing, or game over
  const isSpeakingPausedRef = useRef(false); // Paused due to SpeechSynthesis voice announcements
  const restartTimeoutRef = useRef<any>(null);
  const onFinalCallbackRef = useRef(onFinalTranscript);

  // Timestamps to prevent microphone echo and duplicate results
  const lastProcessedTranscriptRef = useRef<string>('');
  const lastProcessedTimeRef = useRef<number>(0);

  useEffect(() => {
    onFinalCallbackRef.current = onFinalTranscript;
  }, [onFinalTranscript]);

  const safeStartRecognition = useCallback(() => {
    if (!recognitionRef.current) return;
    if (!isManualEnabledRef.current) return;
    if (isSystemPausedRef.current) return;
    if (isSpeakingPausedRef.current || speechService.isCurrentlySpeaking()) return;

    try {
      recognitionRef.current.start();
      setStatus('listening');
      setIsListening(true);
      setError(null);
    } catch {
      // SpeechRecognition might already be running
      setStatus('listening');
      setIsListening(true);
    }
  }, []);

  // Hook into SpeechService lifecycle
  useEffect(() => {
    const unregister = speechService.registerListener({
      onSpeechStart: () => {
        // Automatically pause recognition immediately before voice announcement plays
        isSpeakingPausedRef.current = true;
        setInterimTranscript('');
        clearTimeout(restartTimeoutRef.current);

        if (recognitionRef.current) {
          try {
            recognitionRef.current.abort();
          } catch {
            // ignore
          }
        }
        if (isManualEnabledRef.current) {
          setStatus('speaking');
        }
      },
      onSpeechEnd: () => {
        // Announcement finished and acoustic cooldown elapsed
        isSpeakingPausedRef.current = false;
        setInterimTranscript('');

        // If microphone is enabled and not system-paused by bot thinking, resume listening
        if (isManualEnabledRef.current && !isSystemPausedRef.current) {
          clearTimeout(restartTimeoutRef.current);
          restartTimeoutRef.current = setTimeout(() => {
            safeStartRecognition();
          }, 700);
        } else if (isManualEnabledRef.current) {
          setStatus(isSystemPausedRef.current ? 'processing' : 'idle');
        }
      },
    });

    return () => {
      unregister();
    };
  }, [safeStartRecognition]);

  // Initialize Web Speech Recognition
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setIsSupported(false);
      setStatus('unsupported');
      return;
    }

    setIsSupported(true);

    const recognition = new SpeechRecognition();
    recognition.continuous = continuous;
    recognition.interimResults = true;
    recognition.lang = 'en-US';
    recognition.maxAlternatives = 3;

    recognition.onstart = () => {
      // If speech is currently playing, abort immediately
      if (speechService.isCurrentlySpeaking() || isSpeakingPausedRef.current) {
        try {
          recognition.abort();
        } catch {
          // ignore
        }
        return;
      }
      setStatus('listening');
      setIsListening(true);
      setError(null);
    };

    recognition.onresult = (event: any) => {
      // 1. Drop all audio captured while speech synthesis is active or during acoustic cooldown
      if (speechService.isCurrentlySpeaking() || isSpeakingPausedRef.current) {
        setInterimTranscript('');
        return;
      }

      // 2. Drop if recognition was paused by system or user disabled mic
      if (isSystemPausedRef.current || !isManualEnabledRef.current) {
        setInterimTranscript('');
        return;
      }

      let interim = '';
      let final = '';

      for (let i = event.resultIndex; i < event.results.length; ++i) {
        const item = event.results[i];
        if (item.isFinal) {
          final += item[0].transcript;
        } else {
          interim += item[0].transcript;
        }
      }

      setInterimTranscript(interim);

      if (final.trim()) {
        const cleaned = final.trim();

        // 3. Prevent duplicate speech events within 1000ms
        const now = Date.now();
        if (
          cleaned.toLowerCase() === lastProcessedTranscriptRef.current.toLowerCase() &&
          now - lastProcessedTimeRef.current < 1000
        ) {
          return;
        }

        lastProcessedTranscriptRef.current = cleaned;
        lastProcessedTimeRef.current = now;

        setTranscript(cleaned);
        setInterimTranscript('');

        if (
          onFinalCallbackRef.current &&
          !isSystemPausedRef.current &&
          !isSpeakingPausedRef.current &&
          isManualEnabledRef.current
        ) {
          onFinalCallbackRef.current(cleaned);
        }
      }
    };

    recognition.onerror = (event: any) => {
      const err = event.error;

      // Aborted by pause or speech start is normal, not an error
      if (err === 'aborted') {
        return;
      }

      if (err === 'no-speech') {
        // Normal silence timeout
        return;
      }

      if (err === 'not-allowed' || err === 'service-not-allowed') {
        setError('Microphone access denied. Please allow microphone permissions.');
        setStatus('permission_denied');
        isManualEnabledRef.current = false;
        setIsListening(false);
        return;
      }

      console.warn('[useSpeechRecognition error]:', err);
      // Update UI status for generic errors
      setStatus('error');
      if (err === 'audio-capture' || err === 'network') {
        setError(`Microphone ${err}.`);
      }
    };

    recognition.onend = () => {
      // If speech synthesis is speaking, do not restart now (it will restart in onSpeechEnd)
      if (speechService.isCurrentlySpeaking() || isSpeakingPausedRef.current) {
        return;
      }

      // Auto-restart only if user wants it active and system is not paused
      if (isManualEnabledRef.current && !isSystemPausedRef.current && continuous) {
        clearTimeout(restartTimeoutRef.current);
        restartTimeoutRef.current = setTimeout(() => {
          safeStartRecognition();
        }, 250);
      } else {
        if (!isManualEnabledRef.current) {
          setStatus('idle');
          setIsListening(false);
        }
      }
    };

    recognitionRef.current = recognition;

    return () => {
      clearTimeout(restartTimeoutRef.current);
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
      }
    };
  }, [continuous, safeStartRecognition]);

  // User manually toggles Microphone ON
  const startListening = useCallback(() => {
    setError(null);
    isManualEnabledRef.current = true;
    isSystemPausedRef.current = false;
    setIsListening(true);

    if (speechService.isCurrentlySpeaking() || isSpeakingPausedRef.current) {
      setStatus('speaking');
      return;
    }

    safeStartRecognition();
  }, [safeStartRecognition]);

  // User manually toggles Microphone OFF
  const stopListening = useCallback(() => {
    isManualEnabledRef.current = false;
    isSystemPausedRef.current = false;
    setIsListening(false);
    setStatus('idle');
    setInterimTranscript('');
    clearTimeout(restartTimeoutRef.current);

    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
    }
  }, []);

  // System-level pause (e.g. while AI is thinking or speaking or move processing)
  const pauseListening = useCallback(() => {
    isSystemPausedRef.current = true;
    setInterimTranscript('');
    clearTimeout(restartTimeoutRef.current);

    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
    }
    if (isManualEnabledRef.current) {
      setStatus(
        speechService.isCurrentlySpeaking() || isSpeakingPausedRef.current
          ? 'speaking'
          : 'processing'
      );
    }
  }, []);

  // System-level resume (e.g. when it's player's turn to speak)
  const resumeListening = useCallback(() => {
    isSystemPausedRef.current = false;

    if (!isManualEnabledRef.current) return;
    if (speechService.isCurrentlySpeaking() || isSpeakingPausedRef.current) {
      setStatus('speaking');
      return;
    }

    clearTimeout(restartTimeoutRef.current);
    restartTimeoutRef.current = setTimeout(() => {
      safeStartRecognition();
    }, 250);
  }, [safeStartRecognition]);

  const resetTranscript = useCallback(() => {
    setTranscript('');
    setInterimTranscript('');
  }, []);

  return {
    isSupported,
    isListening,
    status,
    transcript,
    interimTranscript,
    error,
    startListening,
    stopListening,
    pauseListening,
    resumeListening,
    resetTranscript,
  };
}
