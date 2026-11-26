import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { LoginScreen } from "./LoginScreen";

describe("LoginScreen newcomer help", () => {
  it("explains the combined signup and login flow on request", () => {
    render(<LoginScreen />);

    const trigger = screen.getByRole("button", { name: "처음 오셨나요?" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(trigger);

    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText(/처음 쓰는 이름과 비밀번호를 입력하면/)).toBeVisible();
  });
});
