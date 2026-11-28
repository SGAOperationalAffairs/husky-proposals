import { act, cleanup, render, screen } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { enableReports, getSnapshot } from "@/app/_errors/reports";

const toast = vi.fn();
const setSupport = vi.fn();
const setParticipating = vi.fn();
vi.mock("@/components/Toast", () => ({ useToast: () => toast }));
vi.mock("@/app/_support/actions", () => ({ setSupport: (arg: unknown) => setSupport(arg) }));
vi.mock("@/app/_participate/actions", () => ({ setParticipating: (arg: unknown) => setParticipating(arg) }));

import { loadTaps, restoreTap, signInHref } from "./savedTaps";
import {
  PARTICIPATE_HINT,
  participateOnText,
  savedTapDroppedText,
  savedTapKeptText,
  SUPPORT_HINT,
  supportOnText,
  tapMessage,
} from "./messages";
import { useTaps } from "./useTaps";
import type { ViewerTaps } from "./viewerTaps";

const NOW = new Date("2026-11-20T15:00:00.000Z");
const navigate = vi.fn();
const now = () => NOW;

const sample: ViewerTaps = { live: false, signedIn: false, supported: [], participating: [] };
const signedIn: ViewerTaps = { live: true, signedIn: true, supported: [], participating: [] };
const visitor: ViewerTaps = { live: true, signedIn: false, supported: [], participating: [] };

let disable: (() => void) | undefined;
beforeEach(() => {
  disable = enableReports();
  toast.mockReset();
  setSupport.mockReset();
  setParticipating.mockReset();
  navigate.mockReset();
  sessionStorage.clear();
});
afterEach(() => {
  cleanup();
  disable?.();
});

function Harness({ viewer }: { viewer: ViewerTaps }) {
  const t = useTaps(viewer, { navigate, now, boardOf: () => "DAB" })(131, "DAB");
  return (
    <>
      <button type="button" onClick={() => t.onSupportChange(true)}>
        Support on
      </button>
      <button type="button" onClick={() => t.onSupportChange(false)}>
        Support off
      </button>
      <button type="button" onClick={() => t.onParticipateChange(true)}>
        Participate on
      </button>
      <button type="button" onClick={() => t.onParticipateChange(false)}>
        Participate off
      </button>
      <p data-testid="state">
        {`support:${t.supported ? "on" : "off"} participate:${t.participating ? "on" : "off"}`}
      </p>
    </>
  );
}

const state = () => screen.getByTestId("state").textContent;

async function click(name: string) {
  await act(async () => {
    screen.getByRole("button", { name }).click();
  });
}

describe("useTaps (#102)", () => {
  describe("sample mode", () => {
    it("holds taps in the page and toasts, with no action called", async () => {
      render(<Harness viewer={sample} />);
      await click("Support on");
      expect(state()).toBe("support:on participate:off");
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({ title: supportOnText(131), description: SUPPORT_HINT, board: "DAB" }),
      );
      await click("Participate on");
      expect(state()).toBe("support:on participate:on");
      expect(toast).toHaveBeenLastCalledWith(
        expect.objectContaining({ title: participateOnText(131), description: PARTICIPATE_HINT }),
      );
      await click("Support off");
      expect(state()).toBe("support:off participate:on");
      expect(setSupport).not.toHaveBeenCalled();
      expect(setParticipating).not.toHaveBeenCalled();
    });

    it("undo in the toast puts the tap back", async () => {
      render(<Harness viewer={sample} />);
      await click("Support on");
      const { action } = toast.mock.calls[0]![0] as { action: { label: string; onClick: () => void } };
      expect(action.label).toBe("Undo");
      await act(async () => action.onClick());
      expect(state()).toBe("support:off participate:off");
    });
  });

  describe("live mode", () => {
    it("starts with the viewer's own taps pressed", () => {
      render(<Harness viewer={{ ...signedIn, supported: [131], participating: [140] }} />);
      expect(state()).toBe("support:on participate:off");
    });

    it("calls the action, keeps the button pressed, and toasts with Undo", async () => {
      setSupport.mockResolvedValue({ ok: true, number: 131, supported: true, refresh: [] });
      render(<Harness viewer={signedIn} />);
      await click("Support on");
      expect(setSupport).toHaveBeenCalledWith({ number: 131, supported: true });
      expect(state()).toBe("support:on participate:off");
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({ title: supportOnText(131), description: SUPPORT_HINT }),
      );

      const { action } = toast.mock.calls[0]![0] as { action: { onClick: () => void } };
      await act(async () => action.onClick());
      expect(setSupport).toHaveBeenLastCalledWith({ number: 131, supported: false });
    });

    it("calls the participate action with the state the student wants", async () => {
      setParticipating.mockResolvedValue({ ok: true, number: 131, participating: true, refresh: [] });
      render(<Harness viewer={signedIn} />);
      await click("Participate on");
      expect(setParticipating).toHaveBeenCalledWith({ number: 131, participating: true });
      expect(state()).toBe("support:off participate:on");
    });

    it("puts the button back and says why when the action refuses", async () => {
      setSupport.mockResolvedValue({ ok: false, error: { code: "closed" } });
      render(<Harness viewer={signedIn} />);
      await click("Support on");
      expect(state()).toBe("support:off participate:off");
      expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: tapMessage("closed") }));
      expect(getSnapshot().entries).toEqual([]);
    });

    it("reports an unexpected result and puts the button back", async () => {
      setSupport.mockResolvedValue({
        ok: false,
        error: { code: "unexpected", report: { message: "setSupport: database is down" } },
      });
      render(<Harness viewer={signedIn} />);
      await click("Support on");
      expect(state()).toBe("support:off participate:off");
      expect(getSnapshot().entries[0]).toMatchObject({
        source: "action",
        message: "setSupport: database is down",
      });
    });

    it("reports a thrown action, puts the button back, and toasts the try-again text", async () => {
      setSupport.mockRejectedValue(new Error("server blew up"));
      render(<Harness viewer={signedIn} />);
      await click("Support on");
      expect(state()).toBe("support:off participate:off");
      expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: tapMessage("unexpected") }));
      expect(getSnapshot().entries[0]).toMatchObject({ source: "action", message: "server blew up" });
    });

    it("lets the newest tap win when an older one fails later", async () => {
      let failFirst: (value: unknown) => void = () => undefined;
      setSupport
        .mockReturnValueOnce(new Promise((resolve) => (failFirst = resolve)))
        .mockResolvedValueOnce({ ok: true, number: 131, supported: false, refresh: [] });
      render(<Harness viewer={signedIn} />);
      await click("Support on");
      await click("Support off");
      expect(state()).toBe("support:off participate:off");
      await act(async () => failFirst({ ok: false, error: { code: "rate_limited" } }));
      expect(state()).toBe("support:off participate:off");
      expect(toast).not.toHaveBeenCalledWith(expect.objectContaining({ title: tapMessage("rate_limited") }));
    });

    it("forgets a saved tap for the same idea when the student taps again", async () => {
      setSupport.mockResolvedValue({ ok: true, number: 131, supported: false, refresh: [] });
      render(<Harness viewer={signedIn} />);
      // Saved after the mount pass, as if another page left it behind.
      restoreTap({ kind: "support", number: 131, savedAt: NOW.toISOString() });
      await click("Support off");
      expect(loadTaps(NOW)).toEqual([]);
    });
  });

  describe("signed out", () => {
    it("saves a support turned on and goes to sign-in, with no error toast", async () => {
      setSupport.mockResolvedValue({ ok: false, error: { code: "signed_out" } });
      render(<Harness viewer={visitor} />);
      await click("Support on");
      expect(loadTaps(NOW)).toEqual([{ kind: "support", number: 131, savedAt: NOW.toISOString() }]);
      expect(navigate).toHaveBeenCalledExactlyOnceWith(signInHref(location.pathname, location.search));
      expect(toast).not.toHaveBeenCalled();
    });

    it("saves a participate turned on and goes to sign-in", async () => {
      setParticipating.mockResolvedValue({ ok: false, error: { code: "signed_out" } });
      render(<Harness viewer={visitor} />);
      await click("Participate on");
      expect(loadTaps(NOW)).toEqual([{ kind: "participate", number: 131, savedAt: NOW.toISOString() }]);
      expect(navigate).toHaveBeenCalledTimes(1);
    });

    it("puts the button back and says so when turning off, saving nothing", async () => {
      setSupport.mockResolvedValue({ ok: false, error: { code: "signed_out" } });
      render(<Harness viewer={{ ...signedIn, supported: [131] }} />);
      await click("Support off");
      expect(state()).toBe("support:on participate:off");
      expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: tapMessage("signed_out") }));
      expect(loadTaps(NOW)).toEqual([]);
      expect(navigate).not.toHaveBeenCalled();
    });
  });

  describe("on mount", () => {
    const saved = { kind: "support" as const, number: 131, savedAt: "2026-11-20T14:00:00.000Z" };

    it("applies a saved tap once, even under Strict Mode", async () => {
      restoreTap(saved);
      setSupport.mockResolvedValue({ ok: true, number: 131, supported: true, refresh: [] });
      render(
        <StrictMode>
          <Harness viewer={signedIn} />
        </StrictMode>,
      );
      await act(async () => undefined);
      expect(setSupport).toHaveBeenCalledTimes(1);
      expect(setSupport).toHaveBeenCalledWith({ number: 131, supported: true });
      expect(state()).toBe("support:on participate:off");
      // R1-L1: the toast after sign-in carries the board color like every other toast.
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({ title: supportOnText(131), board: "DAB" }),
      );
      expect(loadTaps(NOW)).toEqual([]);
    });

    it("keeps a saved tap that is rate limited, and says so", async () => {
      restoreTap(saved);
      setSupport.mockResolvedValue({ ok: false, error: { code: "rate_limited" } });
      render(<Harness viewer={signedIn} />);
      await act(async () => undefined);
      expect(loadTaps(NOW)).toEqual([saved]);
      expect(toast).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ title: savedTapKeptText(131) }),
      );
      expect(navigate).not.toHaveBeenCalled();
      expect(state()).toBe("support:off participate:off");
    });

    it("drops a saved tap whose idea is closed, and says so", async () => {
      restoreTap(saved);
      setSupport.mockResolvedValue({ ok: false, error: { code: "closed" } });
      render(<Harness viewer={signedIn} />);
      await act(async () => undefined);
      expect(loadTaps(NOW)).toEqual([]);
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({ title: savedTapDroppedText(131, "closed") }),
      );
    });

    it("applies nothing for a visitor, or in sample mode", async () => {
      restoreTap(saved);
      render(<Harness viewer={visitor} />);
      cleanup();
      render(<Harness viewer={sample} />);
      await act(async () => undefined);
      expect(setSupport).not.toHaveBeenCalled();
      expect(loadTaps(NOW)).toEqual([saved]);
    });
  });
});
