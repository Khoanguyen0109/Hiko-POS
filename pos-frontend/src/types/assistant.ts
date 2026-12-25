/** Follows `pos-backend/services/assistant/`. */
export interface AssistantPrompt {
  id: string;
  label: string;
  kind: "read" | "import" | "export" | "schedule";
}

/** An action that the user has to confirm. */
export interface AssistantSlip {
  draftId: string;
  title: string;
  /** Text of the confirm button. */
  confirm: string;
  /** Why it cannot be confirmed; empty if it can. */
  blocked: string;
  rows: [label: string, value: string][];
}

export interface AssistantChoice {
  label: string;
  /** Sent when the user picks it. */
  text: string;
}

export interface AssistantReply {
  reply: string | null;
  slip: AssistantSlip | null;
  choices: AssistantChoice[] | null;
}
