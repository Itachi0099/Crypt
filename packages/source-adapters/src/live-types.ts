import type { PlatformRelationship } from "./platform-links.js";

export type LiveSource = "MusicBrainz" | "Internet Archive";
export type LiveKind = "artist" | "release" | "label" | "track";

export interface CatalogLink {
  id: string;
  name: string;
  kind: "artist" | "label";
}

export interface ListeningLink {
  service: string;
  url: string;
}

export interface LiveResult {
  id: string;
  kind: LiveKind;
  source: LiveSource;
  name: string;
  url: string;
  credits: readonly string[];
  description?: string;
  date?: string;
  tags: readonly string[];
  related: readonly CatalogLink[];
  archivedReleaseId?: string;
  licenseUrl?: string;
  platformLinks?: PlatformRelationship[];
  listeningLinks?: ListeningLink[];
}

export interface ArchiveTrack {
  archiveId: string;
  file: string;
  title: string;
  release: string;
  creator: string;
  bytes: number;
  mime: string;
  sourceUrl: string;
  licenseUrl: string;
}

export const MAX_AUDIO_BYTES = 16 * 1024 * 1024;
export const MAX_AUDIO_SECONDS = 45;
