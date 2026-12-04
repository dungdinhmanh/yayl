import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GAMES } from "../data";
import InstallDialog from "./InstallDialog";

const api = vi.hoisted(() => ({
  chooseInstallFolder: vi.fn(),
  fetchDiskSpace: vi.fn(),
  fetchDownloadBytes: vi.fn(),
  fileUrl: (path: string) => `file:///${path}`,
  formatBytes: (bytes: number) => `${bytes} B`,
  openInstallFolder: vi.fn(),
}));

vi.mock("../lib/ipc", () => api);

const t = (key: string) => key;
const PATH = "E:\\Games\\YAYL\\StellaSora_EN";

function renderDialog(onConfirm = vi.fn(), onClose = vi.fn()) {
  return render(
    <InstallDialog
      profileId="stella"
      game={GAMES.stella}
      initialPath={PATH}
      t={t}
      onClose={onClose}
      onConfirm={onConfirm}
    />,
  );
}

describe("InstallDialog", () => {
  beforeEach(() => {
    api.fetchDownloadBytes.mockReset();
    api.fetchDiskSpace.mockReset();
    api.chooseInstallFolder.mockReset();
    api.fetchDownloadBytes.mockResolvedValue(100);
    api.fetchDiskSpace.mockResolvedValue({ freeBytes: 500, totalBytes: 1000 });
  });

  it("waits for the debounced disk query before enabling confirm", async () => {
    const onConfirm = vi.fn();
    renderDialog(onConfirm);

    const confirm = screen.getByRole("button", { name: "install.confirm" });
    expect(confirm.hasAttribute("disabled")).toBe(true);

    await waitFor(() => expect(confirm.hasAttribute("disabled")).toBe(false));
    expect(api.fetchDiskSpace).toHaveBeenCalledWith(PATH);
    expect(screen.queryByRole("alert")).toBeNull();

    fireEvent.click(confirm);
    expect(onConfirm).toHaveBeenCalledWith(PATH);
  });

  it("disables confirm and warns when the disk is too small", async () => {
    api.fetchDownloadBytes.mockResolvedValue(800);
    renderDialog();

    const confirm = screen.getByRole("button", { name: "install.confirm" });
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain("install.notEnough"),
    );
    expect(confirm.hasAttribute("disabled")).toBe(true);
  });

  it("surfaces a disk query failure", async () => {
    api.fetchDiskSpace.mockRejectedValue(new Error("no disk"));
    renderDialog();

    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain("install.spaceError"),
    );
    expect(screen.getByRole("button", { name: "install.confirm" }).hasAttribute("disabled")).toBe(
      true,
    );
  });

  it("retries a failed size lookup", async () => {
    api.fetchDownloadBytes.mockRejectedValueOnce(new Error("offline"));
    renderDialog();

    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain("install.sizeError"),
    );

    fireEvent.click(screen.getByRole("button", { name: "install.retry" }));

    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
    expect(api.fetchDownloadBytes).toHaveBeenCalledTimes(2);
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "install.confirm" }).hasAttribute("disabled")).toBe(
        false,
      ),
    );
  });

  it("closes on Escape", () => {
    const onClose = vi.fn();
    renderDialog(vi.fn(), onClose);

    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalled();
  });
});
