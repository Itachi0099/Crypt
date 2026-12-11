export interface AudioFeatures {
  seconds: number;
  tempo: number | null;
  tempoConfidence: number;
  rmsDb: number;
  centroidHz: number;
  rolloffHz: number;
  bandEnergy: number[];
  pitchClasses: number[];
}

const frameSize = 2048;
const hopSize = 256;
const bandCuts = [60, 150, 350, 800, 1800, 4000];

function fft(real: Float64Array, imaginary: Float64Array) {
  const count = real.length;
  for (let i = 1, reflected = 0; i < count; i++) {
    let bit = count >> 1;
    while (reflected & bit) {
      reflected ^= bit;
      bit >>= 1;
    }
    reflected ^= bit;
    if (i < reflected) {
      const sample = real[i]!;
      real[i] = real[reflected]!;
      real[reflected] = sample;
    }
  }

  for (let width = 2; width <= count; width *= 2) {
    const half = width / 2;
    const cosine = Math.cos((-2 * Math.PI) / width);
    const sine = Math.sin((-2 * Math.PI) / width);
    for (let start = 0; start < count; start += width) {
      let wReal = 1;
      let wImag = 0;
      for (let offset = 0; offset < half; offset++) {
        const left = start + offset;
        const right = left + half;
        const evenReal = real[left]!;
        const evenImag = imaginary[left]!;
        const oddReal = real[right]! * wReal - imaginary[right]! * wImag;
        const oddImag = real[right]! * wImag + imaginary[right]! * wReal;
        real[left] = evenReal + oddReal;
        imaginary[left] = evenImag + oddImag;
        real[right] = evenReal - oddReal;
        imaginary[right] = evenImag - oddImag;
        const nextReal = wReal * cosine - wImag * sine;
        wImag = wReal * sine + wImag * cosine;
        wReal = nextReal;
      }
    }
  }
}

function estimateTempo(onsets: number[], framesPerSecond: number) {
  if (onsets.length < framesPerSecond * 6) return { tempo: null, tempoConfidence: 0 };
  const sorted = [...onsets].sort((a, b) => a - b);
  const variation =
    sorted[Math.floor(sorted.length * 0.95)]! - sorted[Math.floor(sorted.length / 2)]!;
  if (variation < 0.02) return { tempo: null, tempoConfidence: 0 };
  const mean = onsets.reduce((sum, value) => sum + value, 0) / onsets.length;
  const centered = onsets.map((value) => value - mean);
  const minLag = Math.ceil((60 * framesPerSecond) / 185);
  const maxLag = Math.floor((60 * framesPerSecond) / 62);
  const correlation = (lag: number) => {
    let cross = 0;
    let early = 0;
    let late = 0;
    for (let i = lag; i < centered.length; i++) {
      const a = centered[i]!;
      const b = centered[i - lag]!;
      cross += a * b;
      early += a * a;
      late += b * b;
    }
    return early && late ? cross / Math.sqrt(early * late) : 0;
  };
  const peaks = Array.from({ length: maxLag - minLag + 3 }, (_, i) => correlation(i + minLag - 1));
  let bestStrength = 0;
  let winningLag = 0;
  let confidence = 0;
  for (let i = 1; i < peaks.length - 1; i++) {
    const peak = peaks[i]!;
    if (peak < peaks[i - 1]! || peak <= peaks[i + 1]!) continue;
    const lag = minLag + i - 1;
    const bpm = (60 * framesPerSecond) / lag;
    const strength = peak * (1 - 0.12 * Math.abs(Math.log2(bpm / 118)));
    if (strength > bestStrength) {
      bestStrength = strength;
      confidence = peak;
      const divisor = peaks[i - 1]! - 2 * peak + peaks[i + 1]!;
      winningLag = lag + (divisor ? (0.5 * (peaks[i - 1]! - peaks[i + 1]!)) / divisor : 0);
    }
  }
  return {
    tempo:
      winningLag && confidence >= 0.22 ? Math.round((60 * framesPerSecond) / winningLag) : null,
    tempoConfidence: Math.max(0, Math.min(1, confidence)),
  };
}

const distribution = (values: Float64Array) => {
  const total = values.reduce((sum, value) => sum + value, 0);
  return Array.from(values, (value) => (total ? value / total : 0));
};

export function analyzeAudio(samples: Float32Array, sampleRate: number): AudioFeatures {
  if (
    !Number.isFinite(sampleRate) ||
    sampleRate < 8000 ||
    sampleRate > 48000 ||
    samples.length < sampleRate * 3 ||
    samples.length > sampleRate * 46
  ) {
    throw new Error("Audio analysis needs between 3 and 45 seconds of samples.");
  }
  const real = new Float64Array(frameSize);
  const imaginary = new Float64Array(frameSize);
  const count = frameSize / 2;
  const power = new Float64Array(count);
  const previous = new Float64Array(count);
  const window = Float64Array.from(
    { length: frameSize },
    (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (frameSize - 1))
  );
  const bands = new Float64Array(bandCuts.length + 1);
  const pitches = new Float64Array(12);
  const onsets: number[] = [];
  const resolution = sampleRate / frameSize;
  const bandByBin = Array.from(
    { length: count },
    (_, bin) => bandCuts.filter((cut) => bin * resolution >= cut).length
  );
  const pitchByBin = Array.from({ length: count }, (_, bin) => {
    const hz = bin * resolution;
    if (hz < 85 || hz > 3500) return -1;
    return ((Math.round(69 + 12 * Math.log2(hz / 440)) % 12) + 12) % 12;
  });
  let active = 0;
  let centroid = 0;
  let rolloff = 0;
  let rmsTotal = 0;

  for (let start = 0; start + frameSize <= samples.length; start += hopSize) {
    let sum = 0;
    for (let i = 0; i < frameSize; i++) {
      const sample = samples[start + i]!;
      real[i] = sample * window[i]!;
      sum += sample * sample;
    }
    imaginary.fill(0);
    fft(real, imaginary);
    const rms = Math.sqrt(sum / frameSize);
    let energy = 0;
    let weighted = 0;
    let flux = 0;

    for (let bin = 1; bin < count; bin++) {
      const value = real[bin]! ** 2 + imaginary[bin]! ** 2;
      power[bin] = value;
      energy += value;
      weighted += value * bin * resolution;
      const magnitude = Math.log1p(value);
      flux += Math.max(0, magnitude - previous[bin]!);
      previous[bin] = magnitude;
    }
    onsets.push(start && energy > 0 ? flux / Math.max(1, Math.log1p(energy)) : 0);

    if (rms < 0.0005 || energy <= 0) continue;
    active++;
    centroid += weighted / energy;
    rmsTotal += rms * rms;
    let cumulative = 0;
    let foundRolloff = false;
    for (let bin = 1; bin < count; bin++) {
      const value = power[bin]!;
      cumulative += value;
      if (!foundRolloff && cumulative >= energy * 0.85) {
        rolloff += bin * resolution;
        foundRolloff = true;
      }
      const band = bandByBin[bin]!;
      bands[band] = bands[band]! + value / energy;
      const pitch = pitchByBin[bin]!;
      if (pitch >= 0 && value > power[bin - 1]! && value >= (power[bin + 1] ?? 0)) {
        pitches[pitch] = pitches[pitch]! + value / energy;
      }
    }
  }

  if (active < sampleRate / hopSize)
    throw new Error("This excerpt has too little audible material to compare.");
  return {
    seconds: Math.round((samples.length / sampleRate) * 10) / 10,
    ...estimateTempo(onsets, sampleRate / hopSize),
    rmsDb: 20 * Math.log10(Math.sqrt(rmsTotal / active)),
    centroidHz: centroid / active,
    rolloffHz: rolloff / active,
    bandEnergy: distribution(bands),
    pitchClasses: distribution(pitches),
  };
}

export function compareAudio(reference: AudioFeatures, candidate: AudioFeatures) {
  const bandDistance =
    reference.bandEnergy.reduce(
      (sum, value, i) => sum + Math.abs(value - (candidate.bandEnergy[i] ?? 0)),
      0
    ) / 2;
  const profile = Math.max(0, 1 - bandDistance);
  const brightness = Math.exp(
    -Math.abs(Math.log2(reference.centroidHz / candidate.centroidHz)) / 1.25
  );
  const pitchDistance =
    reference.pitchClasses.reduce(
      (sum, value, i) => sum + Math.abs(value - (candidate.pitchClasses[i] ?? 0)),
      0
    ) / 2;
  const pitchStrength = Math.min(
    reference.pitchClasses.reduce((a, b) => a + b),
    candidate.pitchClasses.reduce((a, b) => a + b)
  );
  const pitch = Math.max(0, 1 - pitchDistance);
  const tempoDistance =
    reference.tempo && candidate.tempo
      ? Math.abs(Math.log2(reference.tempo / candidate.tempo))
      : null;
  const tempo =
    tempoDistance === null
      ? null
      : Math.exp(-Math.min(tempoDistance, Math.abs(tempoDistance - 1)) * 5);
  const tempoWeight =
    tempo === null ? 0 : 0.2 * Math.min(reference.tempoConfidence, candidate.tempoConfidence);
  const pitchWeight = pitchStrength * 0.15;
  const score =
    (0.5 * profile + 0.2 * brightness + pitchWeight * pitch + tempoWeight * (tempo ?? 0)) /
    (0.7 + pitchWeight + tempoWeight);
  return { score: Math.round(score * 100), profile, brightness, tempo };
}
