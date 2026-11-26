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
    expect(screen.getByText(/회원가입과 로그인이 따로 나뉘어 있지 않아요/)).toBeVisible();
    expect(screen.getByText(/처음 쓰는 이름이면 새 계정이 만들어지고/)).toBeVisible();
  });
});
