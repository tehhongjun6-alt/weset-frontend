// @vitest-environment jsdom

import {
    fireEvent,
    render,
    screen,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiFetch } from "../../api";
import UserProfile from "../../pages/UserProfile";

vi.mock("../../api", () => ({
    apiFetch: vi.fn(),
}));

const otherUser = {
    id: "user-2",
    username: "mika",
    bio: "Powerlifting on weekends",
    avatar_url: null,
    followers_count: 2,
    following_count: 5,
    is_following: false,
    follows_you: true,
    friendship_status: "none",
    is_me: false,
};

const posts = [
    {
        id: 1,
        author_id: "user-2",
        author: "mika",
        content: "Squat day.",
        image_url: null,
    },
];

function renderAt(path) {
    return render(
        <MemoryRouter initialEntries={[path]}>
            <Routes>
                <Route
                    path="/users/:id"
                    element={<UserProfile token="token" />}
                />
                <Route path="/profile" element={<p>My own profile</p>} />
            </Routes>
        </MemoryRouter>
    );
}

function mockProfile(profile, routines = []) {
    apiFetch.mockImplementation((path, options = {}) => {
        if (path === `/routines?author=${profile.id}`) {
            return Promise.resolve({ routines });
        }

        if (path === `/users/${profile.id}`) {
            return Promise.resolve(profile);
        }

        if (path === `/posts?author=${profile.id}`) {
            return Promise.resolve({
                posts,
                has_more: false,
                next_cursor: null,
            });
        }

        if (path === `/users/${profile.id}/follow`) {
            return Promise.resolve(
                options.method === "POST"
                    ? { is_following: true, followers_count: 3 }
                    : { is_following: false, followers_count: 2 }
            );
        }

        return Promise.reject(new Error(`Unexpected ${path}`));
    });
}

describe("another user's profile", () => {
    beforeEach(() => {
        apiFetch.mockReset();
    });

    it("shows their bio, counts and posts", async () => {
        mockProfile(otherUser);
        renderAt("/users/user-2");

        expect(
            await screen.findByRole("heading", { name: "mika" })
        ).toBeInTheDocument();
        expect(
            screen.getByText("Powerlifting on weekends")
        ).toBeInTheDocument();
        expect(screen.getByText("Follows you")).toBeInTheDocument();
        expect(screen.getByText("Squat day.")).toBeInTheDocument();
        expect(screen.getByText("2")).toBeInTheDocument();
        expect(screen.getByText("5")).toBeInTheDocument();
    });

    it("follows and unfollows", async () => {
        mockProfile(otherUser);
        renderAt("/users/user-2");

        fireEvent.click(
            await screen.findByRole("button", { name: "Follow" })
        );

        expect(
            await screen.findByRole("button", { name: "Unfollow" })
        ).toBeInTheDocument();
        expect(screen.getByText("3")).toBeInTheDocument();
        expect(apiFetch).toHaveBeenCalledWith("/users/user-2/follow", {
            method: "POST",
            token: "token",
        });

        fireEvent.click(screen.getByRole("button", { name: "Unfollow" }));

        expect(
            await screen.findByRole("button", { name: "Follow" })
        ).toBeInTheDocument();
        expect(apiFetch).toHaveBeenCalledWith("/users/user-2/follow", {
            method: "DELETE",
            token: "token",
        });
    });

    it("sends you to /profile when it is your own page", async () => {
        mockProfile({ ...otherUser, id: "me", is_me: true });
        renderAt("/users/me");

        expect(
            await screen.findByText("My own profile")
        ).toBeInTheDocument();
    });

    it("shows an error for a missing user", async () => {
        apiFetch.mockRejectedValue(new Error("User not found"));
        renderAt("/users/missing");

        expect(await screen.findByText("User not found")).toBeInTheDocument();
    });

    it("shows their public routines", async () => {
        mockProfile(otherUser, [
            {
                id: 4,
                title: "Leg Day",
                description: "",
                visibility: "public",
                author: "mika",
                exercise_count: 3,
                copy_count: 1,
                body_parts: ["leg"],
            },
        ]);
        renderAt("/users/user-2");

        const link = await screen.findByRole("link", { name: /Leg Day/ });
        expect(link).toHaveAttribute("href", "/routines/4");
        expect(screen.getByText("3 exercises")).toBeInTheDocument();
    });
});
