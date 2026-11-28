/** Display scale for actual PCM loudness, from -60 dBFS (silence) to 0 dBFS. */
export function pcmVolume(samples: ArrayLike<number>) {
  if (!samples.length) return 0;
  let energy = 0;
  for (let i = 0; i < samples.length; i++) {
    const value = Number.isFinite(samples[i]) ? samples[i] : 0;
    energy += value * value;
  }
  return volumeFromEnergy(energy / samples.length);
}

/** One real PCM window per live bar; the whole row reacts, without invented motion. */
export function liveVoiceBars(samples: Float32Array, count = 48) {
  if (!samples.length) return Array.from({ length: count }, () => 0);
  return Array.from({ length: count }, (_, index) => {
    const start = Math.floor(index * samples.length / count);
    const end = Math.max(start + 1, Math.floor((index + 1) * samples.length / count));
    return pcmVolume(samples.subarray(start, end));
  });
}
function volumeFromEnergy(energy: number) {
  if (!(energy > 0)) return 0;
  return Math.max(0, Math.min(1, (10 * Math.log10(energy) + 60) / 60));
}

export function resampleWaveform(values: readonly number[], count = 48) {
  if (!values.length) return [];
  return Array.from({ length: count }, (_, index) => {
    const start = Math.floor(index * values.length / count);
    const end = Math.max(start + 1, Math.floor((index + 1) * values.length / count));
    let peak = 0;
    for (let i = start; i < end; i++) {
      const value = values[Math.min(i, values.length - 1)];
      if (Number.isFinite(value)) peak = Math.max(peak, Math.min(1, Math.max(0, value)));
    }
    return peak;
  });
}

/** Keep the entire recording, with bounded memory and equal-duration buckets. */
export class RecordingEnvelope {
  private buckets: number[] = [];
  private step = 1;
  private pending = 0;
  private peak = 0;
  add(level: number) {
    this.peak = Math.max(this.peak, Number.isFinite(level) ? Math.min(1, Math.max(0, level)) : 0);
    if (++this.pending < this.step) return;
    this.buckets.push(this.peak);
    this.pending = 0;
    this.peak = 0;
    if (this.buckets.length >= 2048) {
      this.buckets = Array.from({ length: 1024 }, (_, i) => Math.max(this.buckets[i * 2], this.buckets[i * 2 + 1]));
      this.step *= 2;
    }
  }
  waveform(count = 48) {
    return resampleWaveform(this.pending ? [...this.buckets, this.peak] : this.buckets, count);
  }
}

/** Actual file envelope, used for older voice messages without stored samples. */
export function decodedWaveform(audio: Pick<AudioBuffer, "length" | "numberOfChannels" | "getChannelData">, count = 48) {
  if (!audio.length || !audio.numberOfChannels) return [];
  const channels = Array.from({ length: Math.min(2, audio.numberOfChannels) }, (_, i) => audio.getChannelData(i));
  return Array.from({ length: count }, (_, index) => {
    const start = Math.floor(index * audio.length / count);
    const end = Math.max(start + 1, Math.floor((index + 1) * audio.length / count));
    const stride = Math.max(1, Math.floor((end - start) / 4096));
    let energy = 0, samples = 0;
    for (const channel of channels) for (let i = start; i < end && i < channel.length; i += stride) { energy += channel[i] * channel[i]; samples++; }
    return volumeFromEnergy(samples ? energy / samples : 0);
  });
}
