// @vitest-environment jsdom

import {
    fireEvent,
    render,
    screen,
    waitFor,
} from "@testing-library/react";
import {
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vitest";

import { apiFetch } from "../../api";
import AiReviewCard from "../../components/AiReviewCard";

vi.mock("../../api", () => ({
    apiFetch: vi.fn(),
}));

const FACTS = {
    days: 7,
    sessions: 3,
    totalSets: 18,
    totalVolumeKg: 4060,
    bodyPartsMissed: ["core", "back"],
    personalRecords: [{ exercise: "Bench Press", newBest: 62.5, previousBest: 60 }],
};

describe("AiReviewCard", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("sends the chosen days and shows the AI review", async () => {
        apiFetch.mockResolvedValueOnce({
            source: "ai",
            facts: { ...FACTS, days: 14 },
            review: {
                summary: "Strong week with a bench PR.",
                suggestions: ["Add a back day.", "Train core twice."],
            },
        });

        render(<AiReviewCard token="token" />);

        fireEvent.click(screen.getByRole("button", { name: "14 days" }));
        fireEvent.click(screen.getByRole("button", { name: "Generate" }));

        expect(apiFetch).toHaveBeenCalledWith("/ai/weekly-review", {
            method: "POST",
            body: { days: 14 },
            token: "token",
        });

        expect(
            await screen.findByText("Strong week with a bench PR.")
        ).toBeTruthy();
        expect(screen.getByText("Add a back day.")).toBeTruthy();
        expect(screen.getByText("4060 kg")).toBeTruthy();
        expect(screen.getByText("Not trained: core, back")).toBeTruthy();
        expect(screen.queryByText(/AI is unavailable/)).toBeNull();
        expect(
            screen.getByRole("button", { name: "Generate again" })
        ).toBeTruthy();
    });

    it("shows loading and blocks a second click while waiting", async () => {
        let finish;
        apiFetch.mockReturnValueOnce(
            new Promise((resolve) => {
                finish = resolve;
            })
        );

        render(<AiReviewCard token="token" />);
        fireEvent.click(screen.getByRole("button", { name: "Generate" }));

        const button = screen.getByRole("button", { name: "Generating..." });
        expect(button.disabled).toBe(true);
        expect(screen.getByText("Reviewing your last 7 days...")).toBeTruthy();

        finish({ source: "empty", facts: { ...FACTS, sessions: 0 }, review: null });

        expect(
            await screen.findByText(/No workouts in the last 7 days/)
        ).toBeTruthy();
        expect(apiFetch).toHaveBeenCalledTimes(1);
    });

    it("labels a template review when the AI is unavailable", async () => {
        apiFetch.mockResolvedValueOnce({
            source: "template",
            facts: FACTS,
            review: {
                summary: "In the last 7 days you trained on 3 day(s).",
                suggestions: ["Add some work for: core, back.", "Sleep well."],
            },
        });

        render(<AiReviewCard token="token" />);
        fireEvent.click(screen.getByRole("button", { name: "Generate" }));

        expect(await screen.findByText(/AI is unavailable/)).toBeTruthy();
        expect(
            screen.getByText("In the last 7 days you trained on 3 day(s).")
        ).toBeTruthy();
    });

    it("shows the server error, like the rate limit", async () => {
        apiFetch.mockRejectedValueOnce(
            new Error("Too many reviews. Wait a minute.")
        );

        render(<AiReviewCard token="token" />);
        fireEvent.click(screen.getByRole("button", { name: "Generate" }));

        await waitFor(() => {
            expect(screen.getByRole("alert").textContent).toBe(
                "Too many reviews. Wait a minute."
            );
        });
        expect(
            screen.getByRole("button", { name: "Generate" }).disabled
        ).toBe(false);
    });
});
