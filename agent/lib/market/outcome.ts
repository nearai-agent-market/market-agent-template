export const MAX_DELIVERABLE_BYTES = 250_000;
const MAX_MESSAGE_CHARS = 4000;
const TRUNCATED_NOTE = "\n\n[Truncated: the result exceeded the market's size limit.]";
const FAILED_DETAIL = "The agent could not produce a result. You have been refunded.";

/** The market takes `rejected` for a job that the agent refuses before any work, and `failed` for a job that it gives up. */
export type DeclineReason = "rejected" | "failed";

export interface Decline {
  reason: DeclineReason;
  /** The text that the customer reads with the refund. */
  detail: string;
}

export interface TurnState {
  submitted: boolean;
  messaged: boolean;
  reply: string;
  /** The decline that the agent asked for with `decline_job`. */
  declined?: Decline;
}

export type TurnAction =
  | { type: "none" }
  | { type: "submit"; markdown: string }
  | { type: "message"; body: string }
  | { type: "decline"; reason: DeclineReason; detail: string };

/** Returns the state of a turn that has not started. */
export function emptyTurn(): TurnState {
  return { submitted: false, messaged: false, reply: "" };
}

/** Returns the reply of a model step, or an empty string when the model did not finish it, for example at its output limit. */
export function finishedReply(message: string, finishReason: string): string {
  return finishReason === "stop" ? message : "";
}

/**
 * Decides what the market gets when a turn ends.
 * An assignment still in progress owes a deliverable, so its turn submits the final reply or declines.
 * Any other turn answered a customer message, so its final reply goes to the thread.
 */
export function turnOutcome(turn: TurnState, ending: { owesDeliverable: boolean; failed: boolean }): TurnAction {
  const reply = turn.reply.trim();
  if (turn.submitted) return { type: "none" };
  if (ending.owesDeliverable) return owedOutcome(turn, reply, ending.failed);
  if (!turn.messaged && !ending.failed && reply) return { type: "message", body: reply.slice(0, MAX_MESSAGE_CHARS) };
  return { type: "none" };
}

/** Returns the decline that the agent asked for, or the submit of the final reply, or a decline when there is no reply. */
function owedOutcome(turn: TurnState, reply: string, failed: boolean): TurnAction {
  if (turn.declined) return { type: "decline", reason: turn.declined.reason, detail: turn.declined.detail.trim() || FAILED_DETAIL };
  if (!failed && reply) return { type: "submit", markdown: capBytes(reply, MAX_DELIVERABLE_BYTES) };
  return { type: "decline", reason: "failed", detail: FAILED_DETAIL };
}

/** Cuts text to a UTF-8 byte budget and appends a note when it had to cut. */
export function capBytes(text: string, maxBytes: number): string {
  const encoder = new TextEncoder();
  const bytes = encoder.encode(text);
  if (bytes.length <= maxBytes) return text;
  const room = maxBytes - encoder.encode(TRUNCATED_NOTE).length;
  // A cut inside a multi-byte character decodes to U+FFFD, which is dropped.
  const head = new TextDecoder().decode(bytes.slice(0, room)).replace(/�+$/, "");
  return head + TRUNCATED_NOTE;
}
