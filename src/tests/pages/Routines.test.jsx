// @vitest-environment jsdom

import {
    fireEvent,
    render,
    screen,
    waitFor,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { apiFetch } from "../../api";
import RoutineDetail from "../../pages/RoutineDetail";
import RoutineEditor from "../../pages/RoutineEditor";
import Routines from "../../pages/Routines";
import {
    moveItem,
    toRoutinePayload,
    todayString,
} from "../../pages/routineUtils";

vi.mock("../../api", () => ({
    apiFetch: vi.fn(),
}));

const myRoutine = {
    id: 3,
    title: "Push Day",
    description: "Chest and shoulders",
    visibility: "public",
    author_id: "me",
    author: "junzzz",
    author_avatar_url: null,
    copy_count: 2,
    copied_from: null,
    exercise_count: 2,
    body_parts: ["chest", "shoulder"],
    is_mine: true,
    exercises: [
        { id: 1, position: 0, body_part: "chest", exercise_name: "Bench Press", sets: 4, reps: 8, weight: 60 },
        { id: 2, position: 1, body_part: "shoulder", exercise_name: "Shoulder Press", sets: 3, reps: 10, weight: 0 },
    ],
};

const theirRoutine = {
    ...myRoutine,
    id: 8,
    title: "Leg Day",
    author_id: "user-2",
    author: "mika",
    is_mine: false,
};

function renderAt(path) {
    return render(
        <MemoryRouter initialEntries={[path]}>
            <Routes>
                <Route path="/routines" element={<Routines token="t" />} />
                <Route path="/routines/new" element={<RoutineEditor token="t" />} />
                <Route path="/routines/:id" element={<RoutineDetail token="t" />} />
                <Route path="/routines/:id/edit" element={<RoutineEditor token="t" />} />
                <Route path="/workouts" element={<p>Workouts page</p>} />
            </Routes>
        </MemoryRouter>
    );
}

beforeEach(() => {
    apiFetch.mockReset();
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("Routines list", () => {
    it("shows my routines and switches to Discover", async () => {
        apiFetch.mockImplementation(async (path) => {
            if (path === "/routines") {
                return { routines: [myRoutine] };
            }

            if (path === "/routines/discover") {
                return { routines: [theirRoutine], has_more: false, next_cursor: null };
            }

            throw new Error(`Unexpected ${path}`);
        });

        renderAt("/routines");

        expect(await screen.findByText("Push Day")).toBeInTheDocument();
        expect(screen.queryByText("by junzzz")).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole("tab", { name: "Discover" }));

        expect(await screen.findByText("Leg Day")).toBeInTheDocument();
        expect(screen.getByText("by mika")).toBeInTheDocument();
    });

    it("loads more routines on Discover", async () => {
        apiFetch
            .mockResolvedValueOnce({ routines: [theirRoutine], has_more: true, next_cursor: 8 })
            .mockResolvedValueOnce({
                routines: [{ ...theirRoutine, id: 7, title: "Pull Day" }],
                has_more: false,
                next_cursor: null,
            });

        renderAt("/routines?tab=discover");

        fireEvent.click(await screen.findByRole("button", { name: "Load more" }));

        expect(await screen.findByText("Pull Day")).toBeInTheDocument();
        expect(apiFetch).toHaveBeenLastCalledWith("/routines/discover?cursor=8", { token: "t" });
        expect(screen.queryByRole("button", { name: "Load more" })).not.toBeInTheDocument();
    });

    it("shows an empty state", async () => {
        apiFetch.mockResolvedValue({ routines: [] });

        renderAt("/routines");

        expect(await screen.findByText("No routines yet")).toBeInTheDocument();
    });
});

describe("Routine editor", () => {
    it("creates a routine with several exercises", async () => {
        apiFetch.mockImplementation(async (path, options) => {
            if (path === "/routines" && options.method === "POST") {
                return { id: 11 };
            }

            if (path === "/routines/11") {
                return { ...myRoutine, id: 11, title: "Arm Day" };
            }

            throw new Error(`Unexpected ${path}`);
        });

        renderAt("/routines/new");

        fireEvent.change(screen.getByLabelText("Title"), { target: { value: " Arm Day " } });
        fireEvent.change(screen.getByLabelText("Body part 1"), { target: { value: "arm" } });
        fireEvent.change(screen.getByLabelText("Exercise name 1"), { target: { value: "Curl" } });
        fireEvent.change(screen.getByLabelText("Weight 1"), { target: { value: "12.5" } });

        fireEvent.click(screen.getByRole("button", { name: "Add exercise" }));
        fireEvent.change(screen.getByLabelText("Exercise name 2"), { target: { value: "Dips" } });
        fireEvent.click(screen.getByRole("button", { name: "Move exercise 2 up" }));

        fireEvent.click(screen.getByRole("button", { name: "Save routine" }));

        expect(await screen.findByRole("heading", { name: "Arm Day" })).toBeInTheDocument();
        expect(apiFetch).toHaveBeenCalledWith("/routines", {
            method: "POST",
            token: "t",
            body: {
                title: "Arm Day",
                description: "",
                visibility: "public",
                exercises: [
                    { body_part: "chest", exercise_name: "Dips", sets: 3, reps: 10, weight: 0 },
                    { body_part: "arm", exercise_name: "Curl", sets: 3, reps: 10, weight: 12.5 },
                ],
            },
        });
    });

    it("loads an existing routine for editing and saves with PATCH", async () => {
        apiFetch.mockImplementation(async (path, options = {}) => {
            if (path === "/routines/3" && options.method === "PATCH") {
                return { id: 3 };
            }

            if (path === "/routines/3") {
                return myRoutine;
            }

            throw new Error(`Unexpected ${path}`);
        });

        renderAt("/routines/3/edit");

        expect(await screen.findByLabelText("Title")).toHaveValue("Push Day");
        expect(screen.getByLabelText("Exercise name 2")).toHaveValue("Shoulder Press");

        fireEvent.click(screen.getByRole("button", { name: "Remove exercise 2" }));
        fireEvent.click(screen.getByRole("button", { name: "Save routine" }));

        await waitFor(() =>
            expect(apiFetch).toHaveBeenCalledWith(
                "/routines/3",
                expect.objectContaining({ method: "PATCH" })
            )
        );
        const patchCall = apiFetch.mock.calls.find(([, options]) => options?.method === "PATCH");
        expect(patchCall[1].body.exercises).toHaveLength(1);
    });

    it("does not let you edit someone else's routine", async () => {
        apiFetch.mockResolvedValue(theirRoutine);

        renderAt("/routines/8/edit");

        expect(await screen.findByRole("alert")).toHaveTextContent(
            "You can only edit your own routines."
        );
    });
});

describe("Routine detail", () => {
    it("shows the exercises and logs the routine for today", async () => {
        apiFetch.mockImplementation(async (path) => {
            if (path === "/routines/3") {
                return myRoutine;
            }

            if (path === "/routines/3/log") {
                return { logged: 2 };
            }

            throw new Error(`Unexpected ${path}`);
        });

        renderAt("/routines/3");

        expect(await screen.findByText("Bench Press")).toBeInTheDocument();
        expect(screen.getByText("4 × 8 @ 60 kg")).toBeInTheDocument();
        expect(screen.getByText("3 × 10")).toBeInTheDocument();
        expect(screen.getByRole("link", { name: /Edit/ })).toHaveAttribute("href", "/routines/3/edit");
        expect(screen.queryByRole("button", { name: /Copy to my routines/ })).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: /Log today/ }));

        expect(await screen.findByRole("status")).toHaveTextContent("Logged 2 exercises for today.");
        expect(apiFetch).toHaveBeenCalledWith("/routines/3/log", {
            method: "POST",
            body: { workout_date: todayString() },
            token: "t",
        });
    });

    it("copies someone else's routine and opens the copy", async () => {
        apiFetch.mockImplementation(async (path) => {
            if (path === "/routines/8") {
                return theirRoutine;
            }

            if (path === "/routines/8/copy") {
                return { id: 20 };
            }

            if (path === "/routines/20") {
                return {
                    ...myRoutine,
                    id: 20,
                    title: "Leg Day",
                    visibility: "private",
                    copied_from: { id: 8, title: "Leg Day", author: "mika" },
                };
            }

            throw new Error(`Unexpected ${path}`);
        });

        renderAt("/routines/8");

        fireEvent.click(await screen.findByRole("button", { name: /Copy to my routines/ }));

        expect(await screen.findByText(/Copied from/)).toHaveTextContent("Copied from Leg Day by mika");
        expect(screen.getByRole("link", { name: /Edit/ })).toBeInTheDocument();
    });

    it("deletes my routine after confirming", async () => {
        vi.spyOn(window, "confirm").mockReturnValue(true);
        apiFetch.mockImplementation(async (path, options = {}) => {
            if (path === "/routines/3" && options.method === "DELETE") {
                return { id: 3 };
            }

            if (path === "/routines/3") {
                return myRoutine;
            }

            if (path === "/routines") {
                return { routines: [] };
            }

            throw new Error(`Unexpected ${path}`);
        });

        renderAt("/routines/3");

        fireEvent.click(await screen.findByRole("button", { name: /Delete/ }));

        expect(await screen.findByText("No routines yet")).toBeInTheDocument();
    });

    it("shows a message when the routine is private or missing", async () => {
        apiFetch.mockRejectedValue(new Error("Routine not found"));

        renderAt("/routines/99");

        expect(await screen.findByText("Routine unavailable")).toBeInTheDocument();
        expect(screen.getByText("Routine not found")).toBeInTheDocument();
    });
});

describe("routine helpers", () => {
    it("builds today's date in local time", () => {
        expect(todayString(new Date(2026, 0, 5, 23, 30))).toBe("2026-01-05");
    });

    it("moves items and ignores moves past the ends", () => {
        expect(moveItem(["a", "b", "c"], 2, -1)).toEqual(["a", "c", "b"]);
        expect(moveItem(["a", "b"], 0, -1)).toEqual(["a", "b"]);
    });

    it("turns form text into numbers", () => {
        expect(
            toRoutinePayload({
                title: " A ",
                description: "",
                visibility: "private",
                exercises: [{ body_part: "leg", exercise_name: " Squat ", sets: "5", reps: "5", weight: "" }],
            })
        ).toEqual({
            title: "A",
            description: "",
            visibility: "private",
            exercises: [{ body_part: "leg", exercise_name: "Squat", sets: 5, reps: 5, weight: 0 }],
        });
    });
});
