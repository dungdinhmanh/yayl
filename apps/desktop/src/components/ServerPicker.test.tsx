import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import ServerPicker from "./ServerPicker";

const api = vi.hoisted(() => ({
  fetchDownloadBytes: vi.fn(async () => 2048),
  formatBytes: (bytes: number) => `${bytes} B`,
}));

vi.mock("../lib/ipc", () => api);

const t = (key: string) => key;

function renderPicker(onSelect = vi.fn()) {
  return render(
    <ServerPicker gameId="stella" currentId="stella" states={{}} t={t} onSelect={onSelect} />,
  );
}

describe("ServerPicker", () => {
  it("opens on click, closes on Escape, and removes the listeners", async () => {
    const add = vi.spyOn(document, "addEventListener");
    const remove = vi.spyOn(document, "removeEventListener");
    const { unmount } = renderPicker();

    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "server.switch" }));

    expect(screen.getByRole("dialog")).not.toBeNull();
    expect(add).toHaveBeenCalledWith("keydown", expect.any(Function));
    expect(add).toHaveBeenCalledWith("mousedown", expect.any(Function));

    await waitFor(() => expect(screen.getAllByText("2048 B")).toHaveLength(3));
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(remove).toHaveBeenCalledWith("keydown", expect.any(Function));
    expect(remove).toHaveBeenCalledWith("mousedown", expect.any(Function));

    unmount();
  });

  it("selects a server row and closes the popup", async () => {
    const onSelect = vi.fn();
    renderPicker(onSelect);
    fireEvent.click(screen.getByRole("button", { name: "server.switch" }));

    fireEvent.click(screen.getByText("Stella Sora JP").closest("button") as HTMLElement);

    expect(onSelect).toHaveBeenCalledWith("stella-jp");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("closes when the mouse goes down outside the picker", () => {
    renderPicker();
    fireEvent.click(screen.getByRole("button", { name: "server.switch" }));
    expect(screen.getByRole("dialog")).not.toBeNull();

    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
