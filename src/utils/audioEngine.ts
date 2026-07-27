export interface AudioEngineCallbacks {
  onAudioChunk: (base64Pcm: string) => void;
  onAudioLevel: (level: number) => void;
  onError?: (error: Error) => void;
}

export class AudioEngine {
  private inputAudioCtx: AudioContext | null = null;
  private outputAudioCtx: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private processorNode: ScriptProcessorNode | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private highPassFilter: BiquadFilterNode | null = null;
  private lowPassFilter: BiquadFilterNode | null = null;
  private nextStartTime = 0;
  private isListening = false;
  private callbacks: AudioEngineCallbacks;
  private activeOutputSources: AudioBufferSourceNode[] = [];
  
  // Dynamic noise floor estimation for adaptive noise cancellation
  private noiseFloor = 0.002;

  constructor(callbacks: AudioEngineCallbacks) {
    this.callbacks = callbacks;
  }

  public async startCapture(): Promise<void> {
    try {
      const AudioCtxClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.inputAudioCtx = new AudioCtxClass({ sampleRate: 16000 });
      this.outputAudioCtx = new AudioCtxClass({ sampleRate: 24000 });

      // Request browser high-fidelity noise cancellation constraints
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          sampleRate: 16000,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          // Advanced constraint extensions for supported browsers
          // @ts-ignore
          googEchoCancellation: true,
          // @ts-ignore
          googAutoGainControl: true,
          // @ts-ignore
          googNoiseSuppression: true,
          // @ts-ignore
          googHighpassFilter: true,
        },
      });

      this.sourceNode = this.inputAudioCtx.createMediaStreamSource(this.mediaStream);

      // DSP Stage 1: High-Pass Filter at 85 Hz (filters out AC rumble, motor hum)
      this.highPassFilter = this.inputAudioCtx.createBiquadFilter();
      this.highPassFilter.type = 'highpass';
      this.highPassFilter.frequency.setValueAtTime(85, this.inputAudioCtx.currentTime);

      // DSP Stage 2: Low-Pass Filter at 7500 Hz (preserves clear speech formants up to 7.5 kHz)
      this.lowPassFilter = this.inputAudioCtx.createBiquadFilter();
      this.lowPassFilter.type = 'lowpass';
      this.lowPassFilter.frequency.setValueAtTime(7500, this.inputAudioCtx.currentTime);

      // DSP Stage 3: Low-latency Script Processor (2048 samples = ~128ms chunks)
      this.processorNode = this.inputAudioCtx.createScriptProcessor(2048, 1, 1);

      // Connect DSP chain: Source -> HighPass -> LowPass -> Processor -> Destination
      this.sourceNode.connect(this.highPassFilter);
      this.highPassFilter.connect(this.lowPassFilter);
      this.lowPassFilter.connect(this.processorNode);
      this.processorNode.connect(this.inputAudioCtx.destination);

      this.isListening = true;

      this.processorNode.onaudioprocess = (e) => {
        if (!this.isListening) return;

        const inputBuffer = e.inputBuffer.getChannelData(0);
        const currentSampleRate = e.inputBuffer.sampleRate || this.inputAudioCtx?.sampleRate || 16000;

        // Calculate current frame energy (RMS) for audio visualizer
        let sum = 0;
        for (let i = 0; i < inputBuffer.length; i++) {
          sum += inputBuffer[i] * inputBuffer[i];
        }
        const frameRms = Math.sqrt(sum / inputBuffer.length);
        this.callbacks.onAudioLevel(frameRms);

        // Resample inputBuffer to exact 16,000 Hz 16-bit PCM for Gemini Live API
        const pcm16 = this.resampleTo16k(inputBuffer, currentSampleRate);

        // Convert Int16Array buffer to Base64
        const bytes = new Uint8Array(pcm16.buffer, pcm16.byteOffset, pcm16.byteLength);
        let binary = '';
        for (let i = 0; i < bytes.byteLength; i++) {
          binary += String.fromCharCode(bytes[i]);
        }
        const base64Pcm = btoa(binary);

        // Stream all captured mic audio directly to Gemini Live API
        this.callbacks.onAudioChunk(base64Pcm);
      };
    } catch (err) {
      console.error('Failed to initialize AudioEngine capture:', err);
      if (this.callbacks.onError) {
        this.callbacks.onError(err instanceof Error ? err : new Error(String(err)));
      }
      throw err;
    }
  }

  private resampleTo16k(inputData: Float32Array, inputSampleRate: number): Int16Array {
    if (inputSampleRate === 16000) {
      const pcm16 = new Int16Array(inputData.length);
      for (let i = 0; i < inputData.length; i++) {
        const s = Math.max(-1, Math.min(1, inputData[i]));
        pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
      }
      return pcm16;
    }

    const ratio = inputSampleRate / 16000;
    const newLength = Math.floor(inputData.length / ratio);
    const result = new Int16Array(newLength);

    for (let i = 0; i < newLength; i++) {
      const originIdx = i * ratio;
      const index1 = Math.floor(originIdx);
      const index2 = Math.min(index1 + 1, inputData.length - 1);
      const interpolation = originIdx - index1;

      const sample = inputData[index1] * (1 - interpolation) + inputData[index2] * interpolation;
      const clamped = Math.max(-1, Math.min(1, sample));
      result[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
    }

    return result;
  }

  public playPcmChunk(base64Pcm: string): void {
    if (!this.outputAudioCtx) {
      const AudioCtxClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.outputAudioCtx = new AudioCtxClass({ sampleRate: 24000 });
    }

    if (this.outputAudioCtx.state === 'suspended') {
      this.outputAudioCtx.resume();
    }

    try {
      const binary = atob(base64Pcm);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }

      const int16Array = new Int16Array(bytes.buffer);
      const float32Array = new Float32Array(int16Array.length);
      for (let i = 0; i < int16Array.length; i++) {
        float32Array[i] = int16Array[i] / 32768.0;
      }

      const audioBuffer = this.outputAudioCtx.createBuffer(1, float32Array.length, 24000);
      audioBuffer.getChannelData(0).set(float32Array);

      const source = this.outputAudioCtx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(this.outputAudioCtx.destination);

      const currentTime = this.outputAudioCtx.currentTime;
      if (this.nextStartTime < currentTime) {
        this.nextStartTime = currentTime;
      }

      source.start(this.nextStartTime);
      this.nextStartTime += audioBuffer.duration;

      this.activeOutputSources.push(source);
      source.onended = () => {
        const idx = this.activeOutputSources.indexOf(source);
        if (idx !== -1) this.activeOutputSources.splice(idx, 1);
      };
    } catch (err) {
      console.error('Error playing audio chunk:', err);
    }
  }

  public getRemainingPlaybackDuration(): number {
    if (!this.outputAudioCtx) return 0;
    const remaining = this.nextStartTime - this.outputAudioCtx.currentTime;
    return remaining > 0 ? remaining : 0;
  }

  public async waitForPlaybackToFinish(extraBufferMs: number = 300): Promise<void> {
    const remainingMs = Math.round(this.getRemainingPlaybackDuration() * 1000);
    const totalWaitMs = remainingMs + extraBufferMs;
    console.log(`[AUDIO ENGINE] Waiting ${totalWaitMs}ms for speech audio synthesis stream completion...`);
    return new Promise((resolve) => setTimeout(resolve, totalWaitMs));
  }

  public stopPlayback(): void {
    for (const source of this.activeOutputSources) {
      try {
        source.stop();
      } catch (_) {
        // Source already stopped
      }
    }
    this.activeOutputSources = [];
    if (this.outputAudioCtx) {
      this.nextStartTime = this.outputAudioCtx.currentTime;
    }
  }

  public stopMicCapture(): void {
    this.isListening = false;

    if (this.processorNode) {
      this.processorNode.disconnect();
      this.processorNode = null;
    }

    if (this.highPassFilter) {
      this.highPassFilter.disconnect();
      this.highPassFilter = null;
    }

    if (this.lowPassFilter) {
      this.lowPassFilter.disconnect();
      this.lowPassFilter = null;
    }

    if (this.sourceNode) {
      this.sourceNode.disconnect();
      this.sourceNode = null;
    }

    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((track) => track.stop());
      this.mediaStream = null;
    }

    if (this.inputAudioCtx) {
      try {
        this.inputAudioCtx.close();
      } catch (_) {
        // Context already closed
      }
      this.inputAudioCtx = null;
    }
  }

  public stopCapture(): void {
    this.stopMicCapture();
    this.stopPlayback();

    if (this.outputAudioCtx) {
      try {
        this.outputAudioCtx.close();
      } catch (_) {
        // Context already closed
      }
      this.outputAudioCtx = null;
    }
  }
}
