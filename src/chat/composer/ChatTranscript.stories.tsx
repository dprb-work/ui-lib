import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import type {} from "@vitest/browser-playwright";
import { useState } from "react";
import { ChatTranscript } from "./ChatTranscript";
import { ChatMessageContent } from "./ChatMessageContent";
import "./styles.css";

type Message = {
  id: string;
  role: "user" | "assistant" | "tool" | "system";
  text: string;
  reasoning?: string;
  durationMs?: number;
  streaming?: boolean;
};

const messages: readonly Message[] = [
  { id: "1", role: "user", text: "Can you review this change?" },
  {
    id: "2",
    role: "assistant",
    text: "I found one issue in the request flow. The retry currently loses the selected model.",
    reasoning: "Checking the state transition before recommending a fix.",
    durationMs: 1200,
  },
  { id: "3", role: "tool", text: "Read src/chat/request.ts" },
];

const meta = {
  title: "Chat/Transcript",
  component: ChatTranscript<Message>,
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story) => (
      <div className="flex h-[34rem] p-6">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ChatTranscript<Message>>;

export default meta;
type Story = StoryObj<typeof meta>;

function renderMessage(message: Message) {
  return <ChatMessageContent {...message} />;
}

function FollowAfterSendingExample({
  followOnSubmit = true,
}: {
  followOnSubmit?: boolean;
}) {
  const [conversation, setConversation] = useState<readonly Message[]>(
    Array.from(
      { length: 24 },
      (_, index): Message => ({
        id: String(index + 1),
        role: index % 2 === 0 ? "user" : "assistant",
        text: `Earlier message ${index + 1}`,
      }),
    ),
  );
  const [running, setRunning] = useState(false);
  const [followKey, setFollowKey] = useState(0);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <button
        type="button"
        onClick={() => {
          setRunning(true);
          if (followOnSubmit) setFollowKey((value) => value + 1);
          setConversation((current) => [
            ...current,
            { id: "follow-up", role: "user", text: "Please continue." },
            {
              id: "final-response",
              role: "assistant",
              text: "Working…",
              streaming: true,
            },
          ]);
        }}
      >
        Send follow-up
      </button>
      <button
        type="button"
        disabled={!running}
        onClick={() => {
          setConversation((current) =>
            current.map((message) =>
              message.id === "final-response"
                ? {
                    ...message,
                    text: "Final response is visible.\n\nThe completed response stays in view after streaming finishes.",
                    streaming: false,
                  }
                : message,
            ),
          );
          setRunning(false);
        }}
      >
        Complete response
      </button>
      <ChatTranscript
        messages={conversation}
        running={running}
        followKey={followKey}
        renderMessage={renderMessage}
      />
    </div>
  );
}

export const Light: Story = {
  args: { messages, running: false, renderMessage },
};

export const Dark: Story = {
  ...Light,
  globals: { theme: "dark" },
  parameters: { layout: "fullscreen", backgrounds: { default: "dark" } },
};

export const FollowsNewUserMessage: StoryObj<typeof FollowAfterSendingExample> =
  {
    render: () => <FollowAfterSendingExample />,
    play: async ({ canvasElement }) => {
      const canvas = within(canvasElement);
      const transcript = canvas.getByRole("log", {
        name: "Conversation messages",
      });

      transcript.scrollTop = 0;
      transcript.dispatchEvent(new Event("scroll", { bubbles: true }));
      await expect(
        await canvas.findByRole("button", { name: "Return to latest" }),
      ).toBeVisible();

      await userEvent.click(
        canvas.getByRole("button", { name: "Send follow-up" }),
      );

      await userEvent.click(
        canvas.getByRole("button", { name: "Complete response" }),
      );
      // Sending eases to the latest instead of jumping, so the end position arrives within the jump's duration cap.
      await waitFor(async () => {
        const finalResponse = canvas
          .getByText(
            "The completed response stays in view after streaming finishes.",
          )
          .getBoundingClientRect();
        const viewport = transcript.getBoundingClientRect();
        await expect(
          transcript.scrollHeight -
            transcript.scrollTop -
            transcript.clientHeight,
        ).toBeLessThan(1);
        await expect(finalResponse.bottom).toBeLessThanOrEqual(viewport.bottom);
        await expect(finalResponse.top).toBeGreaterThanOrEqual(viewport.top);
      });
      await expect(
        canvas.queryByRole("button", { name: "Return to latest" }),
      ).not.toBeInTheDocument();
    },
  };

export const PreservesPositionOnAcknowledgment: StoryObj<
  typeof FollowAfterSendingExample
> = {
  render: () => <FollowAfterSendingExample followOnSubmit={false} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const transcript = canvas.getByRole("log", {
      name: "Conversation messages",
    });
    transcript.scrollTop = 0;
    transcript.dispatchEvent(new Event("scroll", { bubbles: true }));
    await canvas.findByRole("button", { name: "Return to latest" });
    await userEvent.click(
      canvas.getByRole("button", { name: "Send follow-up" }),
    );
    await userEvent.click(
      canvas.getByRole("button", { name: "Complete response" }),
    );
    await canvas.findByText("Final response is visible.");
    await expect(transcript.scrollTop).toBe(0);
    await expect(
      canvas.getByRole("button", { name: "Return to latest" }),
    ).toBeVisible();
  },
};

function distanceFromLatest(transcript: HTMLElement) {
  return transcript.scrollHeight - transcript.scrollTop - transcript.clientHeight;
}

function frame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

const earlierConversation: readonly Message[] = Array.from(
  { length: 12 },
  (_, index): Message => ({
    id: String(index + 1),
    role: index % 2 === 0 ? "user" : "assistant",
    text: `Earlier message ${index + 1}`,
  }),
);

// Enough paragraphs per step that the follow chase toward the new bottom runs for many frames; the lead opens the reply.
function StreamingReplyExample({ paragraphsPerStep = 3, lead }: { paragraphsPerStep?: number; lead?: string }) {
  const [paragraphs, setParagraphs] = useState(0);
  const reply: Message = {
    id: "reply",
    role: "assistant",
    streaming: true,
    text:
      [
        ...(lead ? [lead] : []),
        ...Array.from(
          { length: paragraphs },
          (_, index) =>
            `Streamed paragraph ${index + 1} explains one more step of the change in enough words to wrap across lines.`,
        ),
      ].join("\n\n") || "Working…",
  };
  return (
    <div className="flex h-full min-h-0 flex-col">
      <button type="button" onClick={() => setParagraphs((value) => value + paragraphsPerStep)}>
        Stream paragraphs
      </button>
      <ChatTranscript
        messages={[...earlierConversation, reply]}
        running
        renderMessage={renderMessage}
      />
    </div>
  );
}

export const KeepsFollowingWhileReplyStreams: StoryObj<
  typeof StreamingReplyExample
> = {
  render: () => <StreamingReplyExample />,
  play: async ({ canvasElement }) => {
    // GIVEN
    const canvas = within(canvasElement);
    const transcript = canvas.getByRole("log", {
      name: "Conversation messages",
    });
    await waitFor(() => expect(distanceFromLatest(transcript)).toBeLessThan(1));

    // WHEN
    // The eased follow scrolls by script while the reply grows; those scrolls are not the reader's.
    for (let step = 0; step < 6; step++) {
      await userEvent.click(
        canvas.getByRole("button", { name: "Stream paragraphs" }),
      );
      await frame();
      await frame();

      // THEN
      await expect(
        canvas.queryByRole("button", { name: "Return to latest" }),
      ).not.toBeInTheDocument();
    }
    await waitFor(() => expect(distanceFromLatest(transcript)).toBeLessThan(1));
    await expect(
      canvas.queryByRole("button", { name: "Return to latest" }),
    ).not.toBeInTheDocument();
  },
};

type Point = { x: number; y: number };

// Distance the chase must still cover when the reader scrolls, so the scroll lands mid-chase.
const chaseRemaining = 600;
// A follow chase that wrongly resumed would visibly move the transcript within this time.
const settleMs = 300;
// Following ends past this distance from the latest (the transcript's follow threshold).
const followThreshold = 48;
// A wheel scroll up smaller than one frame of the chase (its speed cap moves about 20 px a frame), so it lands between a
// chase write and the scroll event that write causes; negative is up.
const wheelUpStep = -10;

function pagePoint({ x, y }: Point): Point {
  // CDP input uses top-level page coordinates; the story runs in a possibly scaled iframe.
  let point = { x, y };
  let frameWindow: Window = window;
  while (frameWindow.frameElement) {
    const frameElement = frameWindow.frameElement as HTMLElement;
    const rect = frameElement.getBoundingClientRect();
    const scale = rect.width / frameElement.offsetWidth;
    point = { x: rect.left + (frameElement.clientLeft + point.x) * scale, y: rect.top + (frameElement.clientTop + point.y) * scale };
    frameWindow = frameWindow.parent;
  }
  return point;
}

async function wheelUpOver(element: HTMLElement) {
  // Trusted input through CDP exists only in Vitest's browser runner, not Storybook's ordinary story runtime.
  const { cdp } = await import("@vitest/browser/context");
  const rect = element.getBoundingClientRect();
  const { x, y } = pagePoint({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
  await cdp().send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
  await cdp().send("Input.dispatchMouseEvent", { type: "mouseWheel", x, y, deltaX: 0, deltaY: wheelUpStep });
}

async function pressShiftSpace() {
  // Trusted keys exist only in Vitest's browser runner; a synthetic key event has no default scroll.
  const { userEvent: browserUser } = await import("@vitest/browser/context");
  await browserUser.keyboard("{Shift>} {/Shift}");
}

async function expectReaderScrollEndsChase(canvasElement: HTMLElement, scrollUp: (transcript: HTMLElement) => Promise<void>) {
  // GIVEN
  const canvas = within(canvasElement);
  const transcript = canvas.getByRole("log", { name: "Conversation messages" });
  await waitFor(() => expect(distanceFromLatest(transcript)).toBeLessThan(1));
  transcript.focus({ preventScroll: true });
  await userEvent.click(canvas.getByRole("button", { name: "Stream paragraphs" }));
  transcript.focus({ preventScroll: true });
  await frame();
  await expect(distanceFromLatest(transcript), "the follow chase is still running").toBeGreaterThan(chaseRemaining);

  // WHEN
  await scrollUp(transcript);

  // THEN
  await expect(await canvas.findByRole("button", { name: "Return to latest" })).toBeVisible();
  await new Promise((resolve) => setTimeout(resolve, settleMs));
  const settled = transcript.scrollTop;
  await new Promise((resolve) => setTimeout(resolve, settleMs));
  await expect(transcript.scrollTop, "the chase does not pull the reader back").toBe(settled);
  await expect(distanceFromLatest(transcript)).toBeGreaterThan(followThreshold);
  await expect(canvas.getByRole("button", { name: "Return to latest" })).toBeVisible();
}

export const WheelUpEndsFollowingMidChase: StoryObj<typeof StreamingReplyExample> = {
  render: () => <StreamingReplyExample paragraphsPerStep={40} />,
  play: ({ canvasElement }) => expectReaderScrollEndsChase(canvasElement, wheelUpOver),
};

export const ShiftSpaceEndsFollowingMidChase: StoryObj<typeof StreamingReplyExample> = {
  render: () => <StreamingReplyExample paragraphsPerStep={40} />,
  play: ({ canvasElement }) => expectReaderScrollEndsChase(canvasElement, pressShiftSpace),
};

// A chase of 40 streamed paragraphs at the follow speed cap reaches the latest well within this.
const chaseTimeoutMs = 10_000;
const codeLead = ["```", ...Array.from({ length: 30 }, (_, index) => `const step${index + 1} = ${index + 1};`), "```"].join("\n");

export const KeyboardScrollInCodeKeepsFollowing: StoryObj<typeof StreamingReplyExample> = {
  render: () => <StreamingReplyExample paragraphsPerStep={40} lead={codeLead} />,
  play: async ({ canvasElement }) => {
    // GIVEN
    const canvas = within(canvasElement);
    const transcript = canvas.getByRole("log", { name: "Conversation messages" });
    await waitFor(() => expect(distanceFromLatest(transcript)).toBeLessThan(1));
    // The code block's own scroll region (CodeText's focusable pre).
    const code = transcript.querySelector("pre[tabindex='0']");
    if (!(code instanceof HTMLElement)) throw new Error("the reply renders a scrollable code block");
    code.scrollTo({ top: code.scrollHeight, behavior: "instant" });
    await waitFor(() => expect(code.scrollTop).toBeGreaterThan(0));
    await userEvent.click(canvas.getByRole("button", { name: "Stream paragraphs" }));
    code.focus({ preventScroll: true });
    await frame();
    await expect(distanceFromLatest(transcript), "the follow chase is still running").toBeGreaterThan(chaseRemaining);
    const codeTop = code.scrollTop;

    // WHEN
    // ArrowUp in a focused, scrolled code block scrolls the code block, not the transcript.
    // Trusted keys exist only in Vitest's browser runner; a synthetic key event has no default scroll.
    const { userEvent: browserUser } = await import("@vitest/browser/context");
    await browserUser.keyboard("{ArrowUp}");

    // THEN
    await waitFor(() => expect(code.scrollTop, "the key scrolls the code block").toBeLessThan(codeTop));
    await waitFor(() => expect(distanceFromLatest(transcript), "the chase reaches the latest").toBeLessThan(1), {
      timeout: chaseTimeoutMs,
    });
    await expect(canvas.queryByRole("button", { name: "Return to latest" })).not.toBeInTheDocument();
  },
};

export const KeepsFocusedMessageInView: StoryObj<
  typeof FollowAfterSendingExample
> = {
  render: () => <FollowAfterSendingExample />,
  play: async ({ canvasElement }) => {
    // GIVEN
    const canvas = within(canvasElement);
    const transcript = canvas.getByRole("log", {
      name: "Conversation messages",
    });
    await waitFor(() => expect(distanceFromLatest(transcript)).toBeLessThan(1));
    const earliest = canvas.getAllByRole("button", {
      name: "Copy assistant message",
    })[0];

    // WHEN
    // Keyboard and screen-reader focus moves scroll the focused control into view without wheel or press input.
    earliest.focus();

    // THEN
    await expect(
      await canvas.findByRole("button", { name: "Return to latest" }),
    ).toBeVisible();
    const settled = transcript.scrollTop;
    // Long enough for a follow animation to visibly move the transcript if one were running.
    await new Promise((resolve) => setTimeout(resolve, 300));
    await expect(transcript.scrollTop).toBe(settled);
    const viewport = transcript.getBoundingClientRect();
    const focused = earliest.getBoundingClientRect();
    await expect(earliest).toHaveFocus();
    await expect(focused.top).toBeGreaterThanOrEqual(viewport.top);
    await expect(focused.bottom).toBeLessThanOrEqual(viewport.bottom);
  },
};

const olderPage: readonly Message[] = [
  { id: "older-1", role: "user", text: "Older question" },
  { id: "older-2", role: "assistant", text: "Older answer" },
];

function HistoryExample() {
  const [conversation, setConversation] = useState<readonly Message[]>(messages);
  return (
    <div className="flex h-full min-h-0 flex-col">
      <button
        type="button"
        onClick={() => setConversation((current) => [...olderPage, ...current])}
      >
        Load earlier
      </button>
      <button
        type="button"
        onClick={() =>
          setConversation((current) => [
            ...current,
            { id: "new", role: "user", text: "A new question" },
          ])
        }
      >
        Add message
      </button>
      <ChatTranscript
        messages={conversation}
        running={false}
        renderMessage={renderMessage}
      />
    </div>
  );
}

export const FadesInOnlyAppendedMessages: StoryObj<typeof HistoryExample> = {
  render: () => <HistoryExample />,
  play: async ({ canvasElement }) => {
    // GIVEN
    const canvas = within(canvasElement);
    const transcript = canvas.getByRole("log", {
      name: "Conversation messages",
    });
    const entered: string[] = [];
    // Recorded as they start, so a short fade cannot finish unseen under load.
    transcript.addEventListener("animationstart", (event) => {
      if (event.target instanceof HTMLElement && event.target.matches("article")) {
        entered.push(event.target.textContent ?? "");
      }
    });
    await expect(
      transcript.getAnimations({ subtree: true }),
      "the first render shows its messages in place",
    ).toHaveLength(0);

    // WHEN
    await userEvent.click(canvas.getByRole("button", { name: "Load earlier" }));
    await canvas.findByText("Older question");
    await frame();
    await frame();

    // THEN
    await expect(entered, "a prepended history page shows in place").toEqual([]);

    // WHEN
    await userEvent.click(canvas.getByRole("button", { name: "Add message" }));

    // THEN
    await waitFor(() => expect(entered).toEqual(["A new question"]));
  },
};
