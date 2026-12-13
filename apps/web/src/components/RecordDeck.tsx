"use client";

import { ArrowUpRight, Pause, Play, RotateCcw } from "lucide-react";
import { useId, useRef, useState } from "react";
import "./record-deck.css";

type Playback = "ready" | "loading" | "playing" | "paused" | "ended" | "error";

const stateLabels: Record<Playback, string> = {
  ready: "Ready to play",
  loading: "Buffering audio…",
  playing: "Now playing",
  paused: "Paused",
  ended: "Highlight ended",
  error: "Can’t play this highlight here",
};

function clock(seconds: number) {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

export function RecordDeck({
  audioUrl,
  title,
  artist,
  release,
  sourceUrl,
  licenseUrl,
  start,
  excerptSeconds,
}: {
  audioUrl: string;
  title: string;
  artist: string;
  release?: string;
  sourceUrl: string;
  licenseUrl: string;
  start: number;
  excerptSeconds: number;
}) {
  const headingId = useId();
  const audio = useRef<HTMLAudioElement>(null);
  const wantsPlay = useRef(false);
  const playAttempt = useRef(0);
  const [state, setState] = useState<Playback>("ready");
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(excerptSeconds);
  const busy = state === "playing" || state === "loading";
  const failed = state === "error";

  function pause() {
    playAttempt.current++;
    wantsPlay.current = false;
    audio.current?.pause();
    setState("paused");
  }

  function toggle() {
    const player = audio.current;
    if (!player || failed) return;
    if (busy) {
      pause();
      return;
    }
    const attempt = ++playAttempt.current;
    wantsPlay.current = true;
    setState("loading");
    if (player.ended) player.currentTime = 0;
    void player.play().catch(() => {
      if (playAttempt.current === attempt && wantsPlay.current) {
        wantsPlay.current = false;
        setState(player.error ? "error" : "paused");
      }
    });
  }

  return (
    <section className="record-deck" aria-labelledby={headingId} data-playback={state}>
      <div className="record-deck-art" aria-hidden="true">
        <div className="record-deck-sleeve">
          <span>CRYPT</span>
          <small>ARCHIVE SERIES</small>
        </div>
        <div className="record-deck-vinyl">
          <span />
        </div>
        <div className="record-deck-arm" />
      </div>
      <div className="record-deck-content">
        <p className="studio-label">CRYPT highlight · short excerpt</p>
        <h3 id={headingId}>
          <bdi>{title}</bdi>
        </h3>
        <p className="record-deck-credit">
          <bdi>{artist || "Artist not credited in this source"}</bdi>
          {release && release !== title && (
            <>
              {" "}
              · <cite>{release}</cite>
            </>
          )}
        </p>
        <audio
          ref={audio}
          className="highlight-audio"
          preload="metadata"
          src={audioUrl}
          onPlay={(event) => {
            if (!wantsPlay.current) return;
            const current = event.currentTarget;
            document.querySelectorAll<HTMLAudioElement>(".highlight-audio").forEach((player) => {
              if (player !== current) player.pause();
            });
          }}
          onPlaying={() => {
            if (wantsPlay.current && !audio.current?.paused) setState("playing");
          }}
          onWaiting={() => {
            if (wantsPlay.current) setState("loading");
          }}
          onPause={(event) => {
            if (!event.currentTarget.paused) return;
            const ended = event.currentTarget.ended;
            wantsPlay.current = false;
            setState((previous) => (previous === "error" ? previous : ended ? "ended" : "paused"));
          }}
          onEnded={() => {
            wantsPlay.current = false;
            setState("ended");
          }}
          onError={() => {
            wantsPlay.current = false;
            setState("error");
          }}
          onTimeUpdate={(event) => setPosition(event.currentTarget.currentTime)}
          onLoadedMetadata={(event) => {
            const seconds = event.currentTarget.duration;
            if (Number.isFinite(seconds) && seconds > 0) setDuration(seconds);
          }}
        />
        <div className="record-deck-controls">
          <button
            className="record-deck-play"
            type="button"
            onClick={toggle}
            disabled={failed}
            aria-label={
              busy ? "Pause highlight" : state === "ended" ? "Replay highlight" : "Play highlight"
            }
          >
            {busy ? (
              <Pause size={16} aria-hidden="true" />
            ) : state === "ended" ? (
              <RotateCcw size={16} aria-hidden="true" />
            ) : (
              <Play size={16} aria-hidden="true" />
            )}
          </button>
          <div className="record-deck-progress">
            <input
              type="range"
              aria-label="Highlight position"
              aria-valuetext={`${clock(position)} of ${clock(duration)}`}
              min={0}
              max={duration}
              step={0.1}
              value={Math.min(position, duration)}
              disabled={failed}
              onChange={(event) => {
                const player = audio.current;
                const target = event.currentTarget.valueAsNumber;
                if (!player || player.readyState === 0 || !Number.isFinite(target)) return;
                player.currentTime = target;
                setPosition(target);
              }}
            />
            <div className="record-deck-times">
              <span>{clock(position)}</span>
              <span>{clock(duration)}</span>
            </div>
          </div>
        </div>
        <p role="status" className="record-deck-status">
          {stateLabels[state]}
        </p>
        <div className="record-deck-source">
          <p>Excerpt starts at {clock(start)} in the original.</p>
          <div className="record-deck-links">
            <a href={sourceUrl} className="inline-action" target="_blank" rel="noopener">
              Open original on Internet Archive <ArrowUpRight size={13} aria-hidden="true" />
            </a>
            <a href={licenseUrl} className="inline-action" target="_blank" rel="noopener">
              License
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
