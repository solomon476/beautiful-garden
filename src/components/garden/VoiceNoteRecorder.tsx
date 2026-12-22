import React, { useState, useRef, useEffect } from 'react';
import { Mic, Square, RefreshCw } from 'lucide-react';
import { mediaStorage } from '../../utils/mediaStorage';
import { soundEngine } from '../../utils/audio';
import { GardenAudioPlayer } from './GardenAudioPlayer';

interface VoiceNoteRecorderProps {
  onRecorded: (dataUrl: string, durationSeconds: number, fileName: string) => void;
  onReset?: () => void;
  onCancel?: () => void;
}

export const VoiceNoteRecorder: React.FC<VoiceNoteRecorderProps> = ({ onRecorded, onReset, onCancel }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [duration, setDuration] = useState(0);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const durationRef = useRef<number>(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, []);

  const startRecording = async () => {
    setErrorMsg(null);
    setAudioUrl(null);
    setDuration(0);
    durationRef.current = 0;
    audioChunksRef.current = [];

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setErrorMsg('Voice recording is not supported on this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      soundEngine.playSparkle();

      const mimeType = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : '';

      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        if (streamRef.current === stream) {
          streamRef.current = null;
        }
        const finalDuration = Math.max(1, durationRef.current);
        const blobType = mimeType || 'audio/webm';
        const audioBlob = new Blob(audioChunksRef.current, { type: blobType });
        const stored = await mediaStorage.saveFile(audioBlob, `VoiceNote-${Date.now()}.${blobType.includes('mp4') ? 'm4a' : 'webm'}`);
        setAudioUrl(stored.dataUrl);
        soundEngine.playSparkle();
        onRecorded(stored.dataUrl, finalDuration, `Voice Note (${formatTime(finalDuration)})`);
      };

      recorder.start(100);
      setIsRecording(true);

      timerRef.current = setInterval(() => {
        durationRef.current += 1;
        setDuration(durationRef.current);
      }, 1000);
    } catch (err: any) {
      console.error(err);
      setErrorMsg('Microphone access denied or not supported on this browser.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      soundEngine.playChime(440, 0.4, 0.08);
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }
  };

  const handleReset = () => {
    setAudioUrl(null);
    setDuration(0);
    setErrorMsg(null);
    onReset?.();
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="p-4 rounded-2xl bg-[#170e2c] border border-pink-400/30 text-white space-y-3.5 shadow-xl">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="p-1.5 rounded-lg bg-pink-500/20 text-pink-300">
            <Mic className="w-4 h-4" />
          </span>
          <span className="font-serif text-sm font-semibold text-pink-100">
            Record a Personal Voice Note 🎙️
          </span>
        </div>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="text-[11px] font-mono text-slate-400 hover:text-white"
          >
            Cancel
          </button>
        )}
      </div>

      {errorMsg ? (
        <div className="p-2.5 rounded-xl bg-rose-950/40 border border-rose-500/30 text-rose-200 text-xs">
          {errorMsg}
        </div>
      ) : isRecording ? (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3.5 rounded-xl bg-rose-500/15 border border-rose-400/40">
          <div className="flex items-center gap-3">
            <span className="w-3.5 h-3.5 rounded-full bg-rose-500 animate-ping shrink-0" />
            <span className="font-mono text-sm text-rose-200 font-bold tracking-widest">
              Recording: {formatTime(duration)}
            </span>
          </div>

          {/* Animated sound wave equalizer during recording */}
          <div className="flex items-center gap-1 h-6">
            {[40, 75, 90, 60, 100, 80, 50, 95, 70, 85, 45, 90].map((h, i) => (
              <div
                key={i}
                className="w-1 bg-gradient-to-t from-rose-500 to-pink-300 rounded-full animate-pulse"
                style={{
                  height: `${h}%`,
                  animationDuration: `${0.35 + (i % 4) * 0.12}s`,
                }}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={stopRecording}
            className="w-full sm:w-auto px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-lg shadow-rose-600/30 active:scale-95 transition-all cursor-pointer"
          >
            <Square className="w-3.5 h-3.5 fill-white" />
            <span>Stop Recording</span>
          </button>
        </div>
      ) : audioUrl ? (
        <div className="space-y-2.5 animate-fade-in">
          <GardenAudioPlayer
            src={audioUrl}
            title="Voice Note Recorded ✨"
            subtitle={`Duration: ${formatTime(duration)} • Attached & ready to pin`}
            expectedDuration={duration}
            isVoiceNote={true}
          />

          <div className="flex items-center justify-between pt-1 text-xs">
            <span className="text-[11px] font-mono text-emerald-300 flex items-center gap-1">
              <span>✓ Voice memo ready</span>
            </span>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-pink-200 text-xs font-mono transition-all cursor-pointer active:scale-95"
              title="Record again"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Record Again ↺</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="text-center py-4 space-y-2">
          <button
            type="button"
            onClick={startRecording}
            className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-full bg-gradient-to-r from-pink-500 via-rose-500 to-purple-600 text-white text-sm font-semibold shadow-xl shadow-pink-500/30 hover:shadow-pink-500/50 hover:scale-105 active:scale-95 transition-all border border-white/20 cursor-pointer"
          >
            <Mic className="w-5 h-5 text-white animate-pulse" />
            <span>Tap to Record Voice Note</span>
          </button>
          <p className="text-[11px] text-pink-200/70 font-light max-w-sm mx-auto">
            Speak from the heart — records cleanly right from your phone or mic.
          </p>
        </div>
      )}
    </div>
  );
};

