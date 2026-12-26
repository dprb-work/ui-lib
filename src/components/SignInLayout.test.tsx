import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test } from "vitest";

import { SignInLayout } from "../index";

const passwordTask = (
  <form aria-label="Unlock with password">
    <label htmlFor="sign-in-password">Password</label>
    <input id="sign-in-password" type="password" />
  </form>
);

test("shows the title as the only page heading beside a decorative lock, and the consumer task", () => {
  const { container } = render(<SignInLayout title="Unlock" className="consumer-sign-in">{passwordTask}</SignInLayout>);

  expect(screen.getByRole("heading")).toEqual(screen.getByRole("heading", { level: 1, name: "Unlock" }));
  expect(screen.queryAllByRole("img")).toEqual([]);
  expect(screen.getByRole("form", { name: "Unlock with password" })).toBeVisible();
  expect(container.firstElementChild).toHaveClass("consumer-sign-in");
});

test("keeps a typed, focused draft through loading and title changes", async () => {
  // GIVEN a partly typed, focused password in the consumer task
  const user = userEvent.setup();
  const { rerender } = render(<SignInLayout title="Unlock">{passwordTask}</SignInLayout>);
  const password = screen.getByLabelText("Password");
  await user.type(password, "correct horse");

  // WHEN loading alignment turns on and off and the title changes around the same task
  rerender(<SignInLayout title="Unlock" loading>{passwordTask}</SignInLayout>);
  rerender(<SignInLayout title="Set up this device">{passwordTask}</SignInLayout>);

  // THEN the same field keeps the typed value and focus
  expect(screen.getByLabelText("Password")).toBe(password);
  expect(password).toHaveValue("correct horse");
  expect(password).toHaveFocus();
});
