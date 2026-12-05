/**
 * @file src/lib/tracking/video-tracking.ts
 * @description Clone fold of upstream `lib/tracking/video-tracking.ts` (pin
 * `ed19717`). The 400-line engagement tracker keeps its public contract —
 * `createVideoTracker(videoElement, config)` returning
 * `{ trackVisibilityChange, cleanup }` — while the raw event POSTs sever to
 * the mock event sink; the video element's play/pause/seek/ended/focus wiring
 * drives the same `VideoTrackingEvent` shapes.
 */
import { trackMockEvent } from "@/mocks/api/event-sink";

type EventType =
  | "loaded"
  | "played"
  | "paused"
  | "seeked"
  | "ended"
  | "focus"
  | "blur";

export interface VideoTrackingEvent {
  linkId: string;
  documentId?: string;
  viewId?: string;
  dataroomId?: string;
  versionNumber: number;
  eventType: EventType;
  startTime: number;
  endTime?: number;
  isPreview?: boolean;
  isMuted?: boolean;
  isFocused?: boolean;
  isFullscreen?: boolean;
  playbackRate?: number;
  volume?: number;
}

class VideoTracker {
  private videoElement: HTMLVideoElement;
  private lastTrackingTime: number = Date.now();
  private trackingConfig: Omit<
    VideoTrackingEvent,
    "startTime" | "endTime" | "eventType"
  >;
  private hasTrackedUnload: boolean = false;
  private readonly onPlay = () => this.track("played");
  private readonly onPause = () => this.track("paused");
  private readonly onEnded = () => this.track("ended");
  private readonly onSeeked = () => this.track("seeked");
  private readonly onLoadedMetadata = () => this.track("loaded");

  constructor(
    videoElement: HTMLVideoElement,
    config: Omit<VideoTrackingEvent, "startTime" | "endTime" | "eventType">,
  ) {
    this.videoElement = videoElement;
    this.trackingConfig = config;

    this.videoElement.addEventListener("play", this.onPlay);
    this.videoElement.addEventListener("pause", this.onPause);
    this.videoElement.addEventListener("ended", this.onEnded);
    this.videoElement.addEventListener("seeked", this.onSeeked);
    this.videoElement.addEventListener("loadedmetadata", this.onLoadedMetadata);
  }

  private track(eventType: EventType, useBeacon = false): void {
    void useBeacon;
    const endTime = Math.round(this.videoElement.currentTime * 1000);
    void trackMockEvent("Video Tracking Event", {
      ...this.trackingConfig,
      eventType,
      startTime: 0,
      endTime,
    });
    this.lastTrackingTime = Date.now();
  }

  public trackVisibilityChange(isVisible: boolean): void {
    if (!isVisible) {
      this.track("blur", true);
      return;
    }
    this.track("focus");
  }

  public cleanup(): void {
    if (this.isPlaying() && !this.hasTrackedUnload) {
      this.hasTrackedUnload = true;
      this.track("played", true);
    }
    this.videoElement.removeEventListener("play", this.onPlay);
    this.videoElement.removeEventListener("pause", this.onPause);
    this.videoElement.removeEventListener("ended", this.onEnded);
    this.videoElement.removeEventListener("seeked", this.onSeeked);
    this.videoElement.removeEventListener(
      "loadedmetadata",
      this.onLoadedMetadata,
    );
  }

  private isPlaying(): boolean {
    return (
      !this.videoElement.paused &&
      !this.videoElement.ended &&
      this.videoElement.readyState > 2
    );
  }
}

export const createVideoTracker = (
  videoElement: HTMLVideoElement,
  config: Omit<VideoTrackingEvent, "startTime" | "endTime" | "eventType">,
) => {
  return new VideoTracker(videoElement, config);
};
