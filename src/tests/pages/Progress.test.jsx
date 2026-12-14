// @vitest-environment jsdom

import {
    fireEvent,
    render,
    screen,
    waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiFetch } from "../../api";
import Progress from "../../pages/Progress";
import {
    formatShortDate,
    getProgressSummary,
} from "../../pages/progressUtils";

vi.mock("../../api", () => ({
    apiFetch: vi.fn(),
}));

// jsdom has no ResizeObserver, which the chart uses to measure itself.
globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
};

const exercises = [
    { exercise_name: "Bench Press", sessions: 3, last_date: "2026-12-10" },
    { exercise_name: "Squat", sessions: 1, last_date: "2026-12-02" },
];

const benchPoints = [
    { date: "2026-12-01", max_weight: 60, volume: 1800, total_sets: 3, total_reps: 30 },
    { date: "2026-12-05", max_weight: 65, volume: 2080, total_sets: 4, total_reps: 32 },
    { date: "2026-12-10", max_weight: 70, volume: 2100, total_sets: 3, total_reps: 30 },
];

function mockApi({ list = exercises, points = {} } = {}) {
    apiFetch.mockImplementation(async (path) => {
        if (path === "/workouts/progress") {
            return { exercises: list };
        }

        const name = decodeURIComponent(path.split("exercise=")[1]);
        return { exercise: name, points: points[name] || [] };
    });
}

function renderProgress(path = "/progress") {
    return render(
        <MemoryRouter initialEntries={[path]}>
            <Progress token="test-token" />
        </MemoryRouter>
    );
}

describe("Progress page", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("shows the first exercise's stats and chart", async () => {
        mockApi({ points: { "Bench Press": benchPoints } });

        renderProgress();

        expect(await screen.findByText("70 kg")).toBeInTheDocument();
        expect(screen.getByText("+10 kg")).toBeInTheDocument();
        expect(screen.getByText("2,100 kg")).toBeInTheDocument();
        expect(screen.getByLabelText("Exercise")).toHaveValue("Bench Press");
        expect(
            screen.getByRole("img", {
                name: "Top weight for Bench Press over 3 sessions",
            })
        ).toBeInTheDocument();
        expect(apiFetch).toHaveBeenCalledWith(
            "/workouts/progress?exercise=Bench%20Press",
            { token: "test-token" }
        );
    });

    it("switches exercise and asks for one more session when there is one", async () => {
        mockApi({
            points: {
                "Bench Press": benchPoints,
                Squat: [
                    { date: "2026-12-02", max_weight: 100, volume: 1500, total_sets: 3, total_reps: 15 },
                ],
            },
        });

        renderProgress();
        await screen.findByText("70 kg");

        fireEvent.change(screen.getByLabelText("Exercise"), {
            target: { value: "Squat" },
        });

        expect(
            await screen.findByText(/Only one session so far/)
        ).toBeInTheDocument();
        expect(screen.getByText("100 kg")).toBeInTheDocument();
    });

    it("opens the exercise named in the URL", async () => {
        mockApi({
            points: {
                Squat: [
                    { date: "2026-12-02", max_weight: 100, volume: 1500, total_sets: 3, total_reps: 15 },
                ],
            },
        });

        renderProgress("/progress?exercise=Squat");

        await waitFor(() =>
            expect(screen.getByLabelText("Exercise")).toHaveValue("Squat")
        );
    });

    it("changes the chart measure", async () => {
        mockApi({ points: { "Bench Press": benchPoints } });

        renderProgress();
        await screen.findByText("70 kg");

        fireEvent.click(screen.getByRole("button", { name: "Volume" }));

        expect(
            screen.getByRole("button", { name: "Volume" })
        ).toHaveAttribute("aria-pressed", "true");
        expect(
            screen.getByRole("img", {
                name: "Volume for Bench Press over 3 sessions",
            })
        ).toBeInTheDocument();
    });

    it("shows an empty state with no workouts", async () => {
        mockApi({ list: [] });

        renderProgress();

        expect(await screen.findByText("No workouts yet")).toBeInTheDocument();
        expect(
            screen.getByRole("link", { name: "Go to Workouts" })
        ).toHaveAttribute("href", "/workouts");
    });

    it("shows an error when loading fails", async () => {
        apiFetch.mockRejectedValue(new Error("Unable to load your exercises"));

        renderProgress();

        expect(await screen.findByRole("alert")).toHaveTextContent(
            "Unable to load your exercises"
        );
    });
});

describe("progress helpers", () => {
    it("formats a date without shifting the day", () => {
        expect(formatShortDate("2026-12-05")).toBe("Dec 5");
    });

    it("summarises the points", () => {
        expect(getProgressSummary(benchPoints)).toEqual({
            sessions: 3,
            bestWeight: 70,
            weightChange: 10,
            bestVolume: 2100,
        });
        expect(getProgressSummary([])).toBeNull();
    });
});
