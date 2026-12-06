import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { X } from "lucide-react";
import { type ChangeEvent, createRef, useState } from "react";
import { describe, expect, test } from "vitest";

import { ComposerInput } from "../chat/composer/ComposerInput";
import { IconButton } from "./IconButton";
import { TextareaInput, TextInput } from "./Inputs";

describe("input trailing content", () => {
  test.each([
    { name: "TextInput", Input: TextInput },
    { name: "TextareaInput", Input: TextareaInput },
  ])("$name keeps editing, native refs and error descriptions alongside a consumer action", async ({ Input }) => {
    const user = userEvent.setup();
    const inputRef = createRef<HTMLInputElement>();
    const textareaRef = createRef<HTMLTextAreaElement>();

    function Example() {
      const [value, setValue] = useState("Draft");
      const [submitted, setSubmitted] = useState(false);
      const props = {
        id: "draft",
        value,
        onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setValue(event.target.value),
        "aria-describedby": "draft-hint",
        error: "Add a repository name.",
        trailing: <IconButton label="Clear draft" size="input" onClick={() => setValue("")}><X aria-hidden="true" /></IconButton>,
      };
      return (
        <form onSubmit={(event) => { event.preventDefault(); setSubmitted(true); }}>
          <label htmlFor="draft">Draft</label>
          {Input === TextInput ? <TextInput {...props} ref={inputRef} /> : <TextareaInput {...props} ref={textareaRef} />}
          <p id="draft-hint">Use the repository name.</p>
          <button type="submit">Save draft</button>
          <output aria-label="Saved">{submitted ? "Saved" : "Not saved"}</output>
        </form>
      );
    }

    render(<Example />);
    const field = screen.getByRole("textbox", { name: "Draft" });
    const nativeField = Input === TextInput ? inputRef.current : textareaRef.current;
    nativeField?.focus();
    expect(field).toHaveFocus();
    expect(field).toHaveAccessibleDescription("Use the repository name. Add a repository name.");
    expect(field).toHaveAttribute("aria-invalid", "true");
    await user.type(field, " repository");
    expect(field).toHaveValue("Draft repository");
    await user.click(screen.getByRole("button", { name: "Clear draft" }));
    expect(field).toHaveValue("");
    expect(screen.getByRole("status", { name: "Saved" })).toHaveTextContent("Not saved");
    await user.type(field, "ui-lib");
    await user.click(screen.getByRole("button", { name: "Save draft" }));
    expect(screen.getByRole("status", { name: "Saved" })).toHaveTextContent(/^Saved$/);
  });

  test("composer trailing action leaves completion, multiline editing and Enter submission usable", async () => {
    const user = userEvent.setup();
    const inputRef = createRef<HTMLTextAreaElement>();

    function Example() {
      const [value, setValue] = useState("");
      const [attached, setAttached] = useState(false);
      const [sent, setSent] = useState("");
      return (
        <>
          <label htmlFor="message">Message</label>
          <ComposerInput
            id="message"
            inputRef={inputRef}
            value={value}
            onValueChange={setValue}
            onSubmit={setSent}
            commands={[{ name: "review" }]}
            skills={[]}
            trailing={<button type="button" onClick={() => setAttached(true)}>Attach context</button>}
          />
          <output aria-label="Context">{attached ? "Context attached" : "No context"}</output>
          <output aria-label="Sent message">{sent}</output>
        </>
      );
    }

    render(<Example />);
    const field = screen.getByRole("textbox", { name: "Message" });
    inputRef.current?.focus();
    expect(field).toHaveFocus();
    await user.type(field, "/rev");
    await user.keyboard("{Tab}");
    expect(field).toHaveValue("/review");
    await user.click(screen.getByRole("button", { name: "Attach context" }));
    expect(screen.getByRole("status", { name: "Context" })).toHaveTextContent("Context attached");
    expect(field).toHaveValue("/review");
    expect(screen.getByRole("status", { name: "Sent message" })).toBeEmptyDOMElement();
    await user.click(field);
    await user.keyboard("{Shift>}{Enter}{/Shift}Check inputs{Enter}");
    expect(field).toHaveValue("/review\nCheck inputs");
    expect(screen.getByRole("status", { name: "Sent message" })).toHaveTextContent("/review Check inputs");
  });
});
