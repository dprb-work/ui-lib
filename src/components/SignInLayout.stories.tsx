import type { Meta, StoryObj } from "@storybook/react-vite";
import { Fingerprint, LoaderCircle } from "lucide-react";
import { useState } from "react";

import { Button } from "./Button";
import { TextInput } from "./Inputs";
import { SignInLayout } from "./SignInLayout";
import { StatusMessage } from "./StatusMessage";
import { ThemeProvider, ThemeSwitch } from "./Theme";

const states = ["passkey", "password", "enroll", "loading", "unavailable", "busy", "invalid"] as const;
type ExampleProps = { state: (typeof states)[number] };
const primary = "h-auto min-h-13 w-full py-2.5 text-base leading-tight";
const field = "h-[2.875rem] text-base";

function DeviceExample({ state }: ExampleProps) {
  const [step, setStep] = useState(state);
  const checking = step === "loading";
  const enroll = step === "enroll";
  const busy = step === "busy";
  const passkey = step === "passkey";
  const rejected = step === "invalid";

  return (
    <ThemeProvider storageKey={null}>
      <main className="grid min-h-dvh grid-rows-[1fr_auto] gap-12 px-6 pt-[max(1.5rem,22svh)] pb-10 font-sans">
        <SignInLayout title={enroll ? "Set up this device" : "Unlock"} loading={checking}>
          {checking ? (
            <StatusMessage role="status" icon={<LoaderCircle size={18} />}>Checking this device…</StatusMessage>
          ) : step === "unavailable" ? (
            <div className="grid gap-5">
              <StatusMessage role="alert" kind="caution">Unable to check this device. Check your connection and try again.</StatusMessage>
              <Button className={primary} onClick={() => setStep("loading")}>Try again</Button>
            </div>
          ) : (
            <form className="grid gap-5" onSubmit={(event) => {
              event.preventDefault();
              setStep(passkey || enroll ? "loading" : "invalid");
            }}>
              {rejected && <StatusMessage role="alert" kind="caution" id="rejection">Password not accepted. Try again.</StatusMessage>}
              {enroll && (
                <div>
                  <label className="mb-1.5 block text-sm font-[550]" htmlFor="code">Enrollment code</label>
                  <TextInput appearance="box" id="code" className={field} autoComplete="one-time-code" required />
                </div>
              )}
              <div hidden={passkey}>
                <label className="mb-1.5 block text-sm font-[550]" htmlFor="password">{enroll ? "New password" : "Password"}</label>
                <input
                  id="password"
                  type="password"
                  className={`ui-field ui-field-box ${field}`}
                  autoComplete={enroll ? "new-password" : "current-password"}
                  aria-invalid={rejected}
                  aria-describedby={rejected ? "rejection" : enroll ? "length" : undefined}
                  defaultValue={busy || state === "invalid" ? "•".repeat(16) : ""}
                  disabled={passkey}
                  minLength={12}
                  maxLength={128}
                  required
                />
                {enroll && <small id="length" className="mt-1.5 block text-sm text-ui-muted-foreground">12 to 128 characters</small>}
              </div>
              <div className="grid gap-1.5">
                {state === "passkey" && (
                  <Button variant="ghost" className="h-auto min-h-[2.875rem] text-[0.9375rem]" onClick={() => setStep(passkey ? "password" : "passkey")}>
                    {passkey ? "Use password instead" : "Use passkey instead"}
                  </Button>
                )}
                <Button type="submit" className={primary} disabled={busy} aria-busy={busy}>
                  {passkey && <Fingerprint aria-hidden="true" />}
                  {passkey ? "Unlock with passkey" : enroll ? "Enroll and unlock" : busy ? "Unlocking…" : "Unlock"}
                </Button>
              </div>
            </form>
          )}
        </SignInLayout>
        <footer className="flex justify-center">
          <ThemeSwitch hideLabel buttonClassName="min-h-11" />
        </footer>
      </main>
    </ThemeProvider>
  );
}

const meta = {
  title: "Components/SignInLayout",
  parameters: { layout: "fullscreen" },
  args: { state: "passkey" },
  argTypes: { state: { control: "select", options: states } },
  render: ({ state }) => <DeviceExample key={state} state={state} />,
} satisfies Meta<ExampleProps>;

export default meta;
export const Device: StoryObj<typeof meta> = {};
