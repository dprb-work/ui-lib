import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, test } from "vitest";

import { ModelControls } from "../composer";

const levels = ["off", "low", "medium", "high", "xhigh", "max"];
const models = [{ value: "terra", label: "Terra" }];

function Controls({ initial, change }: { initial: string; change?: (level: string) => Promise<void> }) {
  const [reasoning, setReasoning] = useState(initial);
  return (
    <ModelControls
      value="terra"
      options={models}
      onValueChange={() => {}}
      reasoning={{
        value: reasoning,
        values: levels,
        // The consumer commits the level only once its own change has finished.
        onValueChange: change ? (level) => change(level).then(() => setReasoning(level)) : setReasoning,
      }}
    />
  );
}

function stepper(label: string) {
  const group = screen.getByRole("group", { name: `Reasoning: ${label}` });
  return {
    group,
    less: within(group).getByRole("button", { name: "Less reasoning" }),
    more: within(group).getByRole("button", { name: "More reasoning" }),
  };
}

describe("reasoning stepper", () => {
  test("steps one level at a time from off to max and back, stopping at both ends", async () => {
    // GIVEN a model whose levels run from off to max, starting at off
    const user = userEvent.setup();
    render(<Controls initial="off" />);
    expect(stepper("Off").less).toBeDisabled();
    expect(stepper("Off").more).toBeEnabled();

    // WHEN the reader raises the level to the top
    for (const label of ["Low", "Medium", "High", "Extra high", "Max"]) {
      await user.click(screen.getByRole("button", { name: "More reasoning" }));
      // THEN each press moves exactly one level and announces it
      expect(stepper(label).group).toBeInTheDocument();
      expect(screen.getByRole("status")).toHaveTextContent(label);
    }
    expect(stepper("Max").more).toBeDisabled();
    expect(stepper("Max").less).toBeEnabled();
    await user.click(stepper("Max").less);
    expect(stepper("Extra high").group).toBeInTheDocument();
  });

  test("a newer pending step survives an earlier step finishing, and each step starts from the shown level", async () => {
    // GIVEN a consumer whose reasoning changes finish asynchronously, in order
    const user = userEvent.setup();
    const finishes: Array<() => void> = [];
    const requested: string[] = [];
    const change = (level: string) => new Promise<void>((resolve) => {
      requested.push(level);
      finishes.push(resolve);
    });
    render(<Controls initial="medium" change={change} />);

    // WHEN the reader presses More twice before the first change finishes
    await user.click(stepper("Medium").more);
    expect(stepper("High").group, "the requested level shows while it is applied").toBeInTheDocument();
    await user.click(stepper("High").more);
    expect(requested).toEqual(["high", "xhigh"]);
    await act(async () => {
      finishes[0]();
      await Promise.resolve();
    });

    // THEN the earlier step's completion does not replace the newer request
    expect(stepper("Extra high").group).toBeInTheDocument();
    await act(async () => {
      finishes[1]();
      await Promise.resolve();
    });
    expect(stepper("Extra high").group).toBeInTheDocument();
    expect(requested).toEqual(["high", "xhigh"]);
  });
});
