import { useEffect, useId, useState } from "react";
import type { ReactElement } from "react";
import { MdClose } from "react-icons/md";
import { canManageStore } from "@/constants/roles";
import type { UserRole } from "@/constants/roles";
import { axiosWrapper } from "@/https/axiosWrapper";
import { baseApi } from "@/redux/api/baseApi";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { getErrorMessage } from "@/shared/lib/apiError";
import { isTimeoutError, SLOW_REQUEST_TIMEOUT_MS } from "@/shared/lib/requestTimeout";
import type { ApiResponse } from "@/types/api";
import type { AssistantPrompt, AssistantReply } from "@/types/assistant";
import { CopilotSlip } from "./CopilotSlip";

interface UserMessage {
  id: string;
  role: "user";
  text: string;
}

interface AssistantMessage extends Partial<Pick<AssistantReply, "slip" | "choices">> {
  id: string;
  role: "assistant";
  text: string;
}

type Message = UserMessage | AssistantMessage;

const STAFF_PROMPTS: AssistantPrompt[] = [
  { id: "stock", label: "How much rice is left?", kind: "read" },
  { id: "shifts", label: "What is my shift this week?", kind: "read" },
  { id: "import", label: "Import 5 kg rice", kind: "import" },
  { id: "export", label: "Export 2 kg chicken for production", kind: "export" },
];

const ADMIN_PROMPTS: AssistantPrompt[] = [
  { id: "week", label: "Who is on Friday dinner?", kind: "read" },
  { id: "assign", label: "Assign Mai to Friday dinner", kind: "schedule" },
];

const promptsForRole = (role: UserRole | ""): AssistantPrompt[] =>
  canManageStore(role) ? [...STAFF_PROMPTS, ...ADMIN_PROMPTS] : STAFF_PROMPTS;

const ERROR_FALLBACK = "The assistant could not answer.";

interface CopilotPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

/** Stays mounted while it is closed, so that the conversation is still there the next time. */
const CopilotPanel = ({ isOpen, onClose }: CopilotPanelProps): ReactElement | null => {
  const titleId = useId();
  const dispatch = useAppDispatch();
  const role = useAppSelector((state) => state.user.role);
  const activeStore = useAppSelector((state) => state.store.activeStore);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [prompts, setPrompts] = useState(() => promptsForRole(role));
  const [messages, setMessages] = useState<Message[]>([]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const desktop = window.matchMedia("(min-width: 1024px)").matches;
    if (desktop) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    let cancelled = false;
    axiosWrapper
      .get<ApiResponse<AssistantPrompt[]>>("/api/assistant/capabilities")
      .then((response) => {
        if (!cancelled && Array.isArray(response.data?.data)) {
          setPrompts(response.data.data);
        }
      })
      .catch(() => {
        if (!cancelled) setPrompts(promptsForRole(role));
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, role]);

  const send = async (text: string, shown?: string): Promise<void> => {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    setDraft("");
    setBusy(true);
    setMessages((current) => [
      ...current,
      { id: `${Date.now()}-user`, role: "user", text: shown || trimmed },
    ]);
    try {
      const response = await axiosWrapper.post<ApiResponse<AssistantReply>>(
        "/api/assistant/chat",
        { text: trimmed },
        { timeout: SLOW_REQUEST_TIMEOUT_MS, isSave: false }
      );
      const { reply, slip, choices } = response.data.data;
      setMessages((current) => [
        ...current,
        {
          id: `${Date.now()}-assistant`,
          role: "assistant",
          text: reply ?? "",
          slip,
          choices,
        },
      ]);
    } catch (error) {
      setMessages((current) => [
        ...current,
        { id: `${Date.now()}-assistant`, role: "assistant", text: getErrorMessage(error, ERROR_FALLBACK) },
      ]);
    } finally {
      setBusy(false);
    }
  };

  const finishSlip = (id: string, text: string): void => {
    setMessages((current) =>
      current.map((message) =>
        message.id === id ? { ...message, slip: null, choices: null, text } : message
      )
    );
  };

  const refreshChangedData = (): void => {
    dispatch(
      baseApi.util.invalidateTags(["StorageItem", "StorageImport", "StorageExport", "Schedule"])
    );
  };

  const confirmSlip = async (message: AssistantMessage): Promise<void> => {
    if (!message.slip?.draftId || message.slip.blocked || busy) return;
    setBusy(true);
    try {
      const response = await axiosWrapper.post<ApiResponse<unknown>>("/api/assistant/commit", {
        draftId: message.slip.draftId,
      });
      finishSlip(message.id, response.data.message || "Saved");
      refreshChangedData();
    } catch (error) {
      if (isTimeoutError(error)) refreshChangedData();
      finishSlip(message.id, getErrorMessage(error, ERROR_FALLBACK));
    } finally {
      setBusy(false);
    }
  };

  const cancelSlip = async (message: AssistantMessage): Promise<void> => {
    if (busy) return;
    setBusy(true);
    try {
      if (message.slip?.draftId) {
        await axiosWrapper.post(
          "/api/assistant/cancel",
          { draftId: message.slip.draftId },
          { isSave: false }
        );
      }
      finishSlip(message.id, "Canceled. Nothing was saved.");
    } catch (error) {
      finishSlip(message.id, getErrorMessage(error, ERROR_FALLBACK));
    } finally {
      setBusy(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50">
      <button
        type="button"
        aria-label="Close copilot"
        className="absolute inset-0 bg-black/50 lg:bg-black/20"
        onClick={onClose}
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="absolute inset-x-0 bottom-0 flex max-h-[85dvh] flex-col overflow-hidden rounded-t-2xl border border-line bg-surface lg:inset-x-auto lg:bottom-4 lg:left-[72px] lg:h-[min(560px,70vh)] lg:w-[380px] lg:rounded-2xl"
        style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
      >
        <div className="flex shrink-0 justify-center pt-3 lg:hidden">
          <div className="h-1 w-10 rounded-full bg-[#555]" />
        </div>
        <header className="flex shrink-0 items-center justify-between border-b border-line px-4 py-3">
          <div>
            <h2 id={titleId} className="text-base font-semibold text-content">
              {activeStore?.name}
            </h2>
            <p className="text-xs text-content-muted">{role || "Staff"}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-content-muted hover:bg-surface-input hover:text-content"
            aria-label="Close"
          >
            <MdClose size={20} />
          </button>
        </header>

        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 py-3">
          {messages.length === 0 ? (
            <div className="flex flex-col gap-2">
              {prompts.map((prompt) => (
                <button
                  key={prompt.id}
                  type="button"
                  disabled={busy}
                  onClick={() => void send(prompt.label)}
                  className="min-h-[48px] rounded-lg border border-line bg-surface-input px-3 text-left text-sm font-medium text-content hover:bg-line"
                >
                  {prompt.label}
                </button>
              ))}
            </div>
          ) : (
            messages.map((message) =>
              message.role === "user" ? (
                <p key={message.id} className="text-sm text-content">
                  {message.text}
                </p>
              ) : (
                <div key={message.id} className="flex flex-col gap-2">
                  {message.text ? (
                    <p className="text-sm text-content-muted">{message.text}</p>
                  ) : null}
                  {message.slip ? (
                    <CopilotSlip
                      slip={message.slip}
                      busy={busy}
                      onConfirm={() => void confirmSlip(message)}
                      onCancel={() => void cancelSlip(message)}
                    />
                  ) : null}
                  {message.choices?.map((choice) => (
                    <button
                      key={choice.text}
                      type="button"
                      disabled={busy}
                      onClick={() => void send(choice.text, choice.label)}
                      className="min-h-[48px] rounded-lg border border-line bg-surface-input px-3 text-left text-sm font-medium text-content hover:bg-line"
                    >
                      {choice.label}
                    </button>
                  ))}
                </div>
              )
            )
          )}
        </div>

        {messages.length > 0 ? (
          <div className="flex shrink-0 gap-2 overflow-x-auto border-t border-line px-4 py-2">
            {prompts.map((prompt) => (
              <button
                key={prompt.id}
                type="button"
                disabled={busy}
                onClick={() => void send(prompt.label)}
                className="shrink-0 rounded-full border border-line px-3 py-2 text-xs font-medium text-content hover:bg-surface-input"
              >
                {prompt.label}
              </button>
            ))}
          </div>
        ) : null}

        <form
          className="flex shrink-0 gap-2 border-t border-line px-4 py-3"
          onSubmit={(event) => {
            event.preventDefault();
            void send(draft);
          }}
        >
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Ask about stock or the week"
            className="min-h-[48px] min-w-0 flex-1 rounded-lg border border-line bg-surface-input px-3 text-sm text-content outline-none placeholder:text-[#666]"
          />
          <button
            type="submit"
            className="min-h-[48px] rounded-lg bg-brand px-4 text-sm font-semibold text-content disabled:opacity-50"
            disabled={!draft.trim() || busy}
          >
            Send
          </button>
        </form>
      </section>
    </div>
  );
};

export default CopilotPanel;
