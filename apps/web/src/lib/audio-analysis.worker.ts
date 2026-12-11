import { analyzeAudio } from "@crypt/ranking";

self.addEventListener(
  "message",
  (message: MessageEvent<{ samples: Float32Array; sampleRate: number }>) => {
    try {
      self.postMessage({ features: analyzeAudio(message.data.samples, message.data.sampleRate) });
    } catch (error) {
      self.postMessage({
        error: error instanceof Error ? error.message : "Audio analysis failed.",
      });
    }
  }
);
