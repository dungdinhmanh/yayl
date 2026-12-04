import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import BubbleProgress from "./BubbleProgress";

const anime = vi.hoisted(() => ({ animate: vi.fn(), remove: vi.fn() }));

vi.mock("animejs", () => anime);

function sizeHost(container: HTMLElement) {
  const host = container.querySelector(".bp") as HTMLElement;
  Object.defineProperty(host, "clientWidth", { configurable: true, value: 200 });
  Object.defineProperty(host, "clientHeight", { configurable: true, value: 24 });
  return host;
}

describe("BubbleProgress", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("paints the progress value and keeps the effect out of the a11y tree", () => {
    const { container } = render(<BubbleProgress progress={0.42} />);
    const root = container.querySelector(".bp") as HTMLElement;

    expect(root).not.toBeNull();
    expect(root.getAttribute("aria-hidden")).toBe("true");
    expect(root.style.getPropertyValue("--bp-p")).toBe("0.42");
    expect(root.querySelector(".bp__fill")).not.toBeNull();
    expect(root.querySelector(".bp__layer")).not.toBeNull();
  });

  it("spawns bubbles up to the progress front and clears them on unmount", () => {
    const { container, unmount } = render(<BubbleProgress progress={1} />);
    const host = sizeHost(container);

    act(() => {
      vi.advanceTimersByTime(200);
    });

    const bubbles = host.querySelectorAll(".bp__bubble");
    const layer = host.querySelector(".bp__layer") as HTMLElement;
    expect(bubbles.length).toBeGreaterThan(0);
    expect(anime.animate).toHaveBeenCalledTimes(bubbles.length);

    unmount();
    expect(anime.remove).toHaveBeenCalled();
    expect(layer.childElementCount).toBe(0);
  });

  it("does nothing when reduced motion is requested", () => {
    vi.spyOn(window, "matchMedia").mockReturnValue({
      matches: true,
      media: "(prefers-reduced-motion: reduce)",
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    } as unknown as MediaQueryList);

    const { container } = render(<BubbleProgress progress={1} />);
    const host = sizeHost(container);

    act(() => {
      vi.advanceTimersByTime(2000);
    });

    expect(host.querySelectorAll(".bp__bubble")).toHaveLength(0);
    expect(anime.animate).not.toHaveBeenCalled();
  });
});
