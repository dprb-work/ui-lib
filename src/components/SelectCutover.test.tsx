import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";

import { SelectInput } from "../index";

test("short option labels retain their full accessible names when selected", async ({ onTestFinished }) => {
  // GIVEN short visible labels with descriptive accessible names
  if (!Object.hasOwn(Element.prototype, "scrollIntoView")) {
    Element.prototype.scrollIntoView = vi.fn();
    onTestFinished(() => { Reflect.deleteProperty(Element.prototype, "scrollIntoView"); });
  }
  const user = userEvent.setup();
  const onValueChange = vi.fn();
  render(<SelectInput label="Time range" defaultValue="month" options={[
    { value: "month", label: "1M", ariaLabel: "Last month" },
    { value: "week", label: "1W", ariaLabel: "Last week" },
  ]} onValueChange={onValueChange} />);
  // WHEN the user chooses the fully named option
  screen.getByRole("combobox", { name: "Time range" }).focus();
  await user.keyboard("{Enter}");
  const week = screen.getByRole("option", { name: "Last week" });
  expect(week).toHaveTextContent("1W");
  await user.click(week);
  // THEN the caller receives its value while the compact visible label survives
  expect(onValueChange).toHaveBeenCalledExactlyOnceWith("week");
  expect(screen.getByRole("combobox", { name: "Time range" })).toHaveTextContent("1W");
});
