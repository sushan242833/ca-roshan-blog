"use client";

import { useSyncExternalStore } from "react";
import { API_BASE_URL } from "@/config/site.config";
import type { ChapterDetailResponse, PostDetailResponse } from "@/types/post";

// The signed-in reader (Google sign-in for "Requires login" posts), kept in
// this browser's localStorage. The token is an opaque session token from the
// backend, sent as a Bearer header straight to the API: no cookie, because the
// API may live on another site, where Safari drops third-party cookies.
//
// Separate from the admin session in every way: different storage key,
// different API routes, and the backend rejects either token on the other's
// routes.

export const READER_SESSION_KEY = "ca_roshan_reader_session";
const CHANGE_EVENT = "ca-roshan-reader-session";

export interface ReaderProfile {
  name: string;
  email: string;
}

export interface ReaderSession {
  token: string;
  expiresAt: string;
  reader: ReaderProfile;
}

/** The backend no longer accepts the stored session (expired or signed out). */
export class ReaderSessionExpiredError extends Error {
  constructor() {
    super("Your sign-in has expired. Please sign in again.");
    this.name = "ReaderSessionExpiredError";
  }
}

export class ReaderRequestError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "ReaderRequestError";
  }
}

function isSession(value: unknown): value is ReaderSession {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  const reader = v.reader as Record<string, unknown> | undefined;
  return (
    typeof v.token === "string" &&
    typeof v.expiresAt === "string" &&
    typeof reader?.name === "string" &&
    typeof reader?.email === "string"
  );
}

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(READER_SESSION_KEY);
  } catch {
    // Storage blocked: the reader stays signed out.
    return null;
  }
}

function notify(): void {
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function parse(raw: string | null): ReaderSession | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (!isSession(value)) return null;
    if (new Date(value.expiresAt).getTime() <= Date.now()) return null;
    return value;
  } catch {
    return null;
  }
}

export function getReaderSession(): ReaderSession | null {
  if (typeof window === "undefined") return null;
  return snapshot();
}

export function saveReaderSession(session: ReaderSession): void {
  try {
    window.localStorage.setItem(READER_SESSION_KEY, JSON.stringify(session));
  } catch {
    // Storage blocked: signed in for this page only (see memorySession).
  }
  memorySession = session;
  notify();
}

export function clearReaderSession(): void {
  try {
    window.localStorage.removeItem(READER_SESSION_KEY);
  } catch {
    // Storage blocked: nothing stored.
  }
  memorySession = null;
  notify();
}

// When storage is blocked the session lives only in memory, so a reader can
// still sign in and read the page they are on.
let memorySession: ReaderSession | null = null;

// useSyncExternalStore needs a stable snapshot, so cache by the raw string.
let cachedRaw: string | null | undefined;
let cachedSession: ReaderSession | null = null;

function snapshot(): ReaderSession | null {
  const raw = readRaw();
  if (raw === null && memorySession) {
    return new Date(memorySession.expiresAt).getTime() > Date.now()
      ? memorySession
      : null;
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedSession = parse(raw);
  }
  return cachedSession;
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, onChange);
  // Another tab signed in or out.
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** The current reader session; null on the server and in the first render. */
export function useReaderSession(): ReaderSession | null {
  return useSyncExternalStore(subscribe, snapshot, () => null);
}

function apiUrl(path: string): string {
  return `${API_BASE_URL}${path}`;
}

interface ReaderApiBody<T> {
  success?: boolean;
  data?: T;
  message?: string;
}

async function unwrap<T>(response: Response): Promise<T> {
  let body: ReaderApiBody<T> | null;
  try {
    body = (await response.json()) as ReaderApiBody<T>;
  } catch {
    body = null;
  }
  if (!response.ok || !body?.success) {
    throw new ReaderRequestError(
      body?.message ?? "Something went wrong. Please try again.",
      response.status,
    );
  }
  return body.data as T;
}

/**
 * A request with the reader's session. A 401 means the backend no longer
 * accepts it, so the stored session is cleared and the caller shows the
 * sign-in prompt again.
 */
async function readerFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const session = snapshot();
  if (!session) throw new ReaderSessionExpiredError();

  const response = await fetch(apiUrl(path), {
    ...init,
    cache: "no-store",
    credentials: "omit",
    headers: { ...init.headers, Authorization: `Bearer ${session.token}` },
  });
  if (response.status === 401) {
    clearReaderSession();
    throw new ReaderSessionExpiredError();
  }
  return unwrap<T>(response);
}

/** Exchanges the Google ID token from the sign-in button for a session. */
export async function signInWithGoogle(
  credential: string,
  newsletter: boolean,
): Promise<ReaderSession> {
  const response = await fetch(apiUrl("/v1/reader/login"), {
    method: "POST",
    credentials: "omit",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ credential, newsletter }),
  });
  const session = await unwrap<ReaderSession>(response);
  saveReaderSession(session);
  return session;
}

export function fetchReaderPost(slug: string): Promise<PostDetailResponse> {
  return readerFetch(`/v1/reader/posts/${encodeURIComponent(slug)}`);
}

export function fetchReaderChapter(
  slug: string,
  chapterId: string,
): Promise<ChapterDetailResponse> {
  return readerFetch(
    `/v1/reader/posts/${encodeURIComponent(slug)}/chapters/${encodeURIComponent(chapterId)}`,
  );
}

export function fetchReaderProfile(): Promise<ReaderProfile> {
  return readerFetch("/v1/reader/me");
}

/** Ends the session on the server, then forgets it here whatever happens. */
export async function signOutReader(): Promise<void> {
  try {
    await readerFetch("/v1/reader/logout", { method: "POST" });
  } catch {
    // Already gone or offline: signing out locally is what the reader asked.
  } finally {
    clearReaderSession();
  }
}

/** Deletes the account on the server; the local session goes with it. */
export async function deleteReaderAccount(): Promise<void> {
  await readerFetch("/v1/reader/me", { method: "DELETE" });
  clearReaderSession();
}
