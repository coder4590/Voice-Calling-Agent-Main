export interface AudioEngineCallbacks {
  onAudioChunk: (base64Pcm: string, isHumanVoice?: boolean) => void;
  onAudioLevel: (level: number, isHumanVoice?: boolean, isBargeInTrigger?: boolean) => void;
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
  private bandPassFilter: BiquadFilterNode | null = null;
  private nextStartTime = 0;
  private isListening = false;
  private callbacks: AudioEngineCallbacks;
  private activeOutputSources: AudioBufferSourceNode[] = [];
  
  // Dynamic noise floor estimation for adaptive noise cancellation
  private noiseFloor = 0.005;
  private speechFrameCount = 0;
  private bargeInFrameCount = 0;

  // Client-Side Voice Activity Detection (VAD) Smart Stream Gating
  private silenceFrameCount = 0;
  private isTransmittingSpeech = false;
  private preRollQueue: string[] = []; // Caches last 3 chunks (~384ms) to ensure smooth Urdu speech onset ("ji", "haan")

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

      // DSP Stage 1: High-Pass Filter at 80 Hz (cuts low-frequency AC rumble without cutting human voice fundamentals)
      this.highPassFilter = this.inputAudioCtx.createBiquadFilter();
      this.highPassFilter.type = 'highpass';
      this.highPassFilter.frequency.setValueAtTime(80, this.inputAudioCtx.currentTime);

      // DSP Stage 2: Low-Pass Filter at 7500 Hz (preserves vocal sibilance and clarity)
      this.lowPassFilter = this.inputAudioCtx.createBiquadFilter();
      this.lowPassFilter.type = 'lowpass';
      this.lowPassFilter.frequency.setValueAtTime(7500, this.inputAudioCtx.currentTime);

      // DSP Stage 3: Neutral Passthrough
      this.bandPassFilter = this.inputAudioCtx.createBiquadFilter();
      this.bandPassFilter.type = 'peaking';
      this.bandPassFilter.frequency.setValueAtTime(1000, this.inputAudioCtx.currentTime);
      this.bandPassFilter.Q.setValueAtTime(0.5, this.inputAudioCtx.currentTime);
      this.bandPassFilter.gain.setValueAtTime(0, this.inputAudioCtx.currentTime);

      // DSP Stage 4: Ultra-low latency Script Processor (512 samples = ~32ms chunks)
      this.processorNode = this.inputAudioCtx.createScriptProcessor(512, 1, 1);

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

        // Calculate current frame energy (RMS) and Zero Crossing Rate (ZCR)
        let sum = 0;
        let zeroCrossings = 0;
        for (let i = 0; i < inputBuffer.length; i++) {
          sum += inputBuffer[i] * inputBuffer[i];
          if (i > 0 && ((inputBuffer[i] >= 0 && inputBuffer[i - 1] < 0) || (inputBuffer[i] < 0 && inputBuffer[i - 1] >= 0))) {
            zeroCrossings++;
          }
        }
        const frameRms = Math.sqrt(sum / inputBuffer.length);
        const zcr = zeroCrossings / inputBuffer.length;

        // Calculate pitch autocorrelation in human vocal pitch range (80 Hz - 320 Hz)
        const pitchCorr = this.getPitchAutocorrelation(inputBuffer, currentSampleRate);

        // Adaptive Noise Floor Tracking
        if (frameRms < 0.02) {
          this.noiseFloor = this.noiseFloor * 0.95 + frameRms * 0.05;
          if (this.noiseFloor < 0.002) this.noiseFloor = 0.002;
          if (this.noiseFloor > 0.02) this.noiseFloor = 0.02;
        }

        // Acoustic Echo & Responsive VAD Handling
        const isPlayingAgentAudio = this.isPlaying();

        // When agent is speaking through speaker, check for intentional sustained vocal barge-in
        if (isPlayingAgentAudio) {
          // Intentional human speech over speaker output requires distinct vocal energy, speech pitch correlation, and vocal ZCR
          const minBargeRms = Math.max(0.052, this.noiseFloor * 5.0);
          const isVocalBargeInCandidate = frameRms >= minBargeRms && pitchCorr >= 0.20 && zcr >= 0.03 && zcr <= 0.38;

          if (isVocalBargeInCandidate) {
            this.bargeInFrameCount = Math.min(10, this.bargeInFrameCount + 1);
          } else {
            // Rapidly decay on noise or speaker-echo frames so isolated noise spikes don't accumulate
            this.bargeInFrameCount = Math.max(0, this.bargeInFrameCount - 2);
          }

          if (this.bargeInFrameCount >= 4) {
            console.log('[AUDIO ENGINE] Sustained human vocal barge-in confirmed! Interrupted AI playback.');
            this.stopPlayback();
            this.bargeInFrameCount = 0;
            this.callbacks.onAudioLevel(frameRms, true, true);
          } else {
            this.callbacks.onAudioLevel(0, false, false);
          }

          // Drop speaker feedback echo while agent is speaking
          return;
        }

        // Reset barge-in frame counter when agent is silent
        this.bargeInFrameCount = 0;

        // Smart ultra-sensitive VAD when AI is silent and listening to the user
        const minRms = Math.max(0.0015, this.noiseFloor * 1.1);
        const isHumanVoice = frameRms >= minRms;

        this.callbacks.onAudioLevel(isHumanVoice ? frameRms : 0, isHumanVoice, false);

        // Convert actual inputBuffer to 16,000 Hz 16-bit PCM for Gemini Live API
        const pcm16 = this.resampleTo16k(inputBuffer, currentSampleRate);

        // Convert Int16Array buffer to Base64
        const bytes = new Uint8Array(pcm16.buffer, pcm16.byteOffset, pcm16.byteLength);
        let binary = '';
        for (let i = 0; i < bytes.byteLength; i++) {
          binary += String.fromCharCode(bytes[i]);
        }
        const base64Pcm = btoa(binary);

        // Continuously stream 16kHz audio chunks to Gemini Live API over WebSocket
        // Continuous PCM audio enables Gemini's server-side VAD to detect turn completion in ultra-low latency (<300ms)
        this.callbacks.onAudioChunk(base64Pcm, isHumanVoice);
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

  public playAudioChunk(base64Pcm: string): void {
    this.playPcmChunk(base64Pcm);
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

  private getPitchAutocorrelation(buffer: Float32Array, sampleRate: number): number {
    const minHz = 80;
    const maxHz = 320;
    const minLag = Math.floor(sampleRate / maxHz);
    const maxLag = Math.ceil(sampleRate / minHz);

    if (buffer.length < maxLag + 256) return 0;

    let energy0 = 0;
    for (let i = 0; i < 256; i++) {
      energy0 += buffer[i] * buffer[i];
    }
    if (energy0 < 0.00005) return 0;

    let maxCorr = 0;
    for (let lag = minLag; lag <= maxLag; lag += 2) {
      let dot = 0;
      let energyLag = 0;
      for (let i = 0; i < 256; i++) {
        const s1 = buffer[i];
        const s2 = buffer[i + lag];
        dot += s1 * s2;
        energyLag += s2 * s2;
      }
      if (energyLag > 0.00005) {
        const normCorr = dot / Math.sqrt(energy0 * energyLag);
        if (normCorr > maxCorr) {
          maxCorr = normCorr;
        }
      }
    }
    return maxCorr;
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

  public isPlaying(): boolean {
    return this.activeOutputSources.length > 0 && this.getRemainingPlaybackDuration() > 0.05;
  }

  public stopPlayback(): void {
    for (const source of this.activeOutputSources) {
      try {
        source.stop(0);
        source.disconnect();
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

    if (this.bandPassFilter) {
      this.bandPassFilter.disconnect();
      this.bandPassFilter = null;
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
