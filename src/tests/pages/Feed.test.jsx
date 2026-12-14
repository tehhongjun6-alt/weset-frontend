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

import { MemoryRouter } from "react-router-dom";

import { apiFetch } from "../../api";
import Feed from "../../pages/Feed";

vi.mock("../../api", () => ({
    apiFetch: vi.fn(),
}));

vi.mock("../../supabaseStorage", () => ({
    createStorageClient: vi.fn(),
}));

const currentUser = {
    id: "user-1",
    username: "hongjun",
};

const posts = [
    {
        id: "post-1",
        author_id: "user-2",
        author: "mika",
        content: "Leg day complete.",
        visibility: "public",
        image_url: "https://example.com/leg-day.jpg",
        created_at: "2026-10-22T12:00:00.000Z",
    },
    {
        id: "post-2",
        author_id: "user-1",
        author: "hongjun",
        content: "Recovery day notes.",
        visibility: "friends-only",
        image_url: null,
        created_at: "2026-10-24T12:00:00.000Z",
    },
];

const users = [
    {
        id: "user-2",
        username: "mika",
        friendship_status: "none",
    },
];

function mockSuccessfulLoad() {
    apiFetch.mockImplementation((path, options = {}) => {
        if (path === "/whoami") {
            return Promise.resolve(currentUser);
        }

        if (path === "/posts") {
            return Promise.resolve({
                posts,
                has_more: false,
                next_cursor: null,
            });
        }

        if (
            path.startsWith("/posts/") &&
            options.method === "PATCH"
        ) {
            return Promise.resolve({
                id: "post-2",
                content: options.body.content.trim(),
                visibility: options.body.visibility,
            });
        }

        if (
            path.startsWith("/posts/") &&
            options.method === "DELETE"
        ) {
            return Promise.resolve({ id: "post-2" });
        }

        if (path === "/users") {
            return Promise.resolve(users);
        }

        if (
            path === "/friend-requests" &&
            options.method === "POST"
        ) {
            return Promise.resolve({ id: "request-1" });
        }

        return Promise.reject(new Error(`Unexpected ${path}`));
    });
}

describe("WESET Fit feed", () => {
    beforeEach(() => {
        apiFetch.mockReset();
    });

    it("renders Instagram-inspired posts without like or comment actions", async () => {
        mockSuccessfulLoad();
        const { container } = render(<MemoryRouter><Feed token="token" /></MemoryRouter>);

        expect(
            await screen.findByRole("region", {
                name: "WESET Fit feed",
            })
        ).toBeInTheDocument();
        expect(await screen.findAllByText("mika")).toHaveLength(2);
        expect(
            screen.getByText("Leg day complete.")
        ).toBeInTheDocument();
        expect(
            screen.getByRole("img", {
                name: "Post by mika",
            })
        ).toHaveClass("fit-post-image");
        expect(
            container.querySelectorAll("article.fit-post")
        ).toHaveLength(2);

        expect(
            screen.queryByRole("button", { name: /like/i })
        ).not.toBeInTheDocument();
        expect(
            screen.queryByRole("button", { name: /comment/i })
        ).not.toBeInTheDocument();
    });

    it("shows Edit and Delete only on the user's own post", async () => {
        mockSuccessfulLoad();
        render(<MemoryRouter><Feed token="token" /></MemoryRouter>);

        await screen.findByText("Recovery day notes.");

        // post-2 is the only post by the signed-in user
        expect(
            screen.getAllByRole("button", { name: "Edit" })
        ).toHaveLength(1);
        expect(
            screen.getAllByRole("button", { name: "Delete" })
        ).toHaveLength(1);
    });

    it("edits the user's own post", async () => {
        mockSuccessfulLoad();
        render(<MemoryRouter><Feed token="token" /></MemoryRouter>);

        fireEvent.click(
            await screen.findByRole("button", { name: "Edit" })
        );

        fireEvent.change(screen.getByLabelText("Caption"), {
            target: { value: "Recovery day, edited." },
        });
        fireEvent.click(screen.getByRole("button", { name: "Save" }));

        // Wait for the save to finish (the edit form closes after this).
        expect(await screen.findByText("Post updated.")).toBeInTheDocument();
        expect(
            screen.getByText("Recovery day, edited.", { selector: "span" })
        ).toBeInTheDocument();
        expect(
            screen.queryByRole("form", { name: "Edit post" })
        ).not.toBeInTheDocument();
        expect(apiFetch).toHaveBeenCalledWith("/posts/post-2", {
            method: "PATCH",
            body: {
                content: "Recovery day, edited.",
                visibility: "friends-only",
            },
            token: "token",
        });
    });

    it("deletes the user's own post after confirming", async () => {
        mockSuccessfulLoad();
        const confirmSpy = vi
            .spyOn(window, "confirm")
            .mockReturnValue(true);
        render(<MemoryRouter><Feed token="token" /></MemoryRouter>);

        fireEvent.click(
            await screen.findByRole("button", { name: "Delete" })
        );

        await waitFor(() => {
            expect(
                screen.queryByText("Recovery day notes.")
            ).not.toBeInTheDocument();
        });
        expect(apiFetch).toHaveBeenCalledWith("/posts/post-2", {
            method: "DELETE",
            token: "token",
        });

        confirmSpy.mockRestore();
    });

    it("keeps the post when delete is cancelled", async () => {
        mockSuccessfulLoad();
        const confirmSpy = vi
            .spyOn(window, "confirm")
            .mockReturnValue(false);
        render(<MemoryRouter><Feed token="token" /></MemoryRouter>);

        fireEvent.click(
            await screen.findByRole("button", { name: "Delete" })
        );

        expect(screen.getByText("Recovery day notes.")).toBeInTheDocument();
        expect(apiFetch).not.toHaveBeenCalledWith(
            "/posts/post-2",
            expect.objectContaining({ method: "DELETE" })
        );

        confirmSpy.mockRestore();
    });

    it("loads the next page with the last post as the cursor", async () => {
        apiFetch.mockImplementation((path) => {
            if (path === "/whoami") {
                return Promise.resolve(currentUser);
            }

            if (path === "/users") {
                return Promise.resolve(users);
            }

            if (path === "/posts") {
                return Promise.resolve({
                    posts,
                    has_more: true,
                    next_cursor: "post-2",
                });
            }

            if (path === "/posts?cursor=post-2") {
                return Promise.resolve({
                    posts: [
                        {
                            id: "post-3",
                            author_id: "user-2",
                            author: "mika",
                            content: "An older post.",
                            visibility: "public",
                            image_url: null,
                            created_at: "2026-10-20T12:00:00.000Z",
                        },
                    ],
                    has_more: false,
                    next_cursor: null,
                });
            }

            return Promise.reject(new Error(`Unexpected ${path}`));
        });

        const { container } = render(<MemoryRouter><Feed token="token" /></MemoryRouter>);

        fireEvent.click(
            await screen.findByRole("button", { name: "Load more" })
        );

        expect(await screen.findByText("An older post.")).toBeInTheDocument();
        expect(
            container.querySelectorAll("article.fit-post")
        ).toHaveLength(3);
        expect(
            screen.queryByRole("button", { name: "Load more" })
        ).not.toBeInTheDocument();
    });

    it("shows friendship controls only for another user's post", async () => {
        mockSuccessfulLoad();
        render(<MemoryRouter><Feed token="token" /></MemoryRouter>);

        const addFriend = await screen.findByRole("button", {
            name: "Add Friend",
        });

        expect(addFriend).toBeInTheDocument();
        expect(
            screen.getAllByRole("button", {
                name: "Add Friend",
            })
        ).toHaveLength(1);

        fireEvent.click(addFriend);

        await waitFor(() => {
            expect(apiFetch).toHaveBeenCalledWith(
                "/friend-requests",
                {
                    method: "POST",
                    body: {
                        receiver_id: "user-2",
                    },
                    token: "token",
                }
            );
        });

        expect(
            await screen.findByRole("button", {
                name: "Requested",
            })
        ).toBeDisabled();
    });

    it("renders a useful empty state", async () => {
        apiFetch.mockImplementation((path) => {
            if (path === "/whoami") {
                return Promise.resolve(currentUser);
            }

            if (path === "/posts") {
                return Promise.resolve({
                    posts: [],
                    has_more: false,
                    next_cursor: null,
                });
            }

            return Promise.resolve([]);
        });

        render(<MemoryRouter><Feed token="token" /></MemoryRouter>);

        expect(
            await screen.findByText(
                "Your Fit feed is ready for its first post."
            )
        ).toBeInTheDocument();
    });

    it("renders loading and API failure states", async () => {
        let rejectRequest;
        apiFetch.mockImplementation(
            () =>
                new Promise((resolve, reject) => {
                    rejectRequest = reject;
                })
        );

        render(<MemoryRouter><Feed token="token" /></MemoryRouter>);
        expect(
            screen.getByText("Loading your Fit feed...")
        ).toBeInTheDocument();

        await waitFor(() => {
            expect(apiFetch).toHaveBeenCalledTimes(3);
        });

        rejectRequest(new Error("Feed unavailable"));

        expect(
            await screen.findByText("Feed unavailable")
        ).toBeInTheDocument();
    });

    it("opens the separate Create Post modal from navigation", async () => {
        mockSuccessfulLoad();
        render(<MemoryRouter><Feed token="token" /></MemoryRouter>);
        await screen.findByRole("region", { name: "WESET Fit feed" });

        document.dispatchEvent(
            new CustomEvent("weset:open-create-post")
        );

        expect(
            await screen.findByRole("dialog", {
                name: "Create post",
            })
        ).toBeInTheDocument();
    });
});
