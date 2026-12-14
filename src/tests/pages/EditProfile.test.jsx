// @vitest-environment jsdom

import {
    fireEvent,
    render,
    screen,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiFetch } from "../../api";
import EditProfile from "../../pages/EditProfile";
import { createStorageClient } from "../../supabaseStorage";

vi.mock("../../api", () => ({
    apiFetch: vi.fn(),
}));

vi.mock("../../supabaseStorage", () => ({
    createStorageClient: vi.fn(),
}));

const me = {
    id: "user-1",
    username: "hongjun",
    bio: "",
    avatar_url: null,
};

function renderPage() {
    return render(
        <MemoryRouter initialEntries={["/profile/edit"]}>
            <Routes>
                <Route
                    path="/profile/edit"
                    element={<EditProfile token="token" />}
                />
                <Route path="/profile" element={<p>Profile page</p>} />
            </Routes>
        </MemoryRouter>
    );
}

describe("edit profile page", () => {
    beforeEach(() => {
        apiFetch.mockReset();
        createStorageClient.mockReset();
    });

    it("saves only the changed fields and returns to the profile", async () => {
        apiFetch.mockImplementation((path) =>
            path === "/whoami"
                ? Promise.resolve(me)
                : Promise.resolve({ ...me, bio: "Morning lifter" })
        );
        renderPage();

        fireEvent.change(await screen.findByLabelText("Bio"), {
            target: { value: "Morning lifter" },
        });
        fireEvent.click(screen.getByRole("button", { name: "Save" }));

        expect(await screen.findByText("Profile page")).toBeInTheDocument();
        expect(apiFetch).toHaveBeenCalledWith("/me", {
            method: "PATCH",
            body: { bio: "Morning lifter" },
            token: "token",
        });
    });

    it("uploads a new avatar into the user's own folder", async () => {
        const upload = vi.fn().mockResolvedValue({ error: null });
        createStorageClient.mockReturnValue({
            storage: { from: () => ({ upload }) },
        });
        apiFetch.mockImplementation((path) =>
            path === "/whoami" ? Promise.resolve(me) : Promise.resolve(me)
        );
        globalThis.URL.createObjectURL = vi.fn(() => "blob:preview");
        globalThis.URL.revokeObjectURL = vi.fn();

        const { container } = renderPage();
        await screen.findByLabelText("Bio");

        const file = new File(["image"], "me.png", { type: "image/png" });
        fireEvent.change(container.querySelector('input[type="file"]'), {
            target: { files: [file] },
        });
        fireEvent.click(screen.getByRole("button", { name: "Save" }));

        expect(await screen.findByText("Profile page")).toBeInTheDocument();
        expect(upload.mock.calls[0][0]).toMatch(/^user-1\/\d+\.png$/);
        expect(apiFetch).toHaveBeenCalledWith("/me", {
            method: "PATCH",
            body: { avatar_path: upload.mock.calls[0][0] },
            token: "token",
        });
    });

    it("shows the server error, such as a taken username", async () => {
        apiFetch.mockImplementation((path) =>
            path === "/whoami"
                ? Promise.resolve(me)
                : Promise.reject(new Error("That username is already taken"))
        );
        renderPage();

        fireEvent.change(await screen.findByLabelText("Username"), {
            target: { value: "taken_name" },
        });
        fireEvent.click(screen.getByRole("button", { name: "Save" }));

        expect(
            await screen.findByText("That username is already taken")
        ).toBeInTheDocument();
    });

    it("rejects an image that is too large", async () => {
        apiFetch.mockResolvedValue(me);
        const { container } = renderPage();
        await screen.findByLabelText("Bio");

        const bigFile = new File(["x".repeat(1024 * 1024 + 1)], "big.png", {
            type: "image/png",
        });
        fireEvent.change(container.querySelector('input[type="file"]'), {
            target: { files: [bigFile] },
        });

        expect(
            screen.getByText("Choose an image smaller than 1 MB.")
        ).toBeInTheDocument();
    });
});
