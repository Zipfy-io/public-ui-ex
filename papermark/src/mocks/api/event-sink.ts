/**
 * Papermark UI Clone — Mock Data Layer: product-event sink.
 *
 * Replaces the severed upstream event pipelines (the workspace analytics
 * `capture` helper and the tag-manager `sendGTMEvent` bridge) with a
 * deterministic in-memory sink: onboarding events (team survey saves,
 * document/link/datatroom creations, template applications) are recorded
 * with a server-style timestamp into a bounded ring (last 100 events), so
 * the flows behave observably without any network call.
 */

import { simulateAsync } from "@/mocks/simulate-async";

/** A recorded product event (upstream analytics payload shape, mocked). */
export interface MockEvent {
  id: string;
  name: string;
  timestamp: string;
  payload: Record<string, unknown>;
}

/** Ring capacity — old events fall off so the sink stays bounded. */
const MAX_EVENTS = 100;

let sequence = 0;
const events: MockEvent[] = [];

/**
 * Records a product event after the standard mock latency (the upstream
 * capture call was fire-and-forget over the network; the mock keeps the
 * awaitable shape so call sites can `await` it inside their flows).
 */
export async function trackMockEvent(
  name: string,
  payload: Record<string, unknown> = {},
): Promise<MockEvent> {
  await simulateAsync(true);
  sequence += 1;
  const event: MockEvent = {
    id: `evt_${sequence.toString(36).padStart(6, "0")}`,
    name,
    timestamp: new Date().toISOString(),
    payload,
  };
  events.push(event);
  if (events.length > MAX_EVENTS) {
    events.splice(0, events.length - MAX_EVENTS);
  }
  return event;
}

/** Snapshot of the recorded events, newest first. */
export function getMockEvents(): MockEvent[] {
  return [...events].reverse();
}
