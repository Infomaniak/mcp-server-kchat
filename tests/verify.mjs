import { test, describe } from "node:test";
import assert from "node:assert";
import { KchatClient } from "../dist/kchat-client.js";

describe("KchatClient instantiation", () => {
    test("creates a client with token and teamName", () => {
        const client = new KchatClient("test-token", "test-team");
        assert.ok(client);
    });

    test("exposes all expected methods", () => {
        const client = new KchatClient("test-token", "test-team");
        const methods = [
            "getTeamByName", "getChannels", "postMessage", "addReaction",
            "getPostForChannel", "getPost", "getThread", "getUsers", "getUser",
            "getCurrentUser", "getUserByUsername", "createDirectChannel", "sendDirectMessage",
        ];
        for (const m of methods) {
            assert.strictEqual(
                typeof client[m],
                "function",
                `method ${m} should be a function`
            );
        }
    });
});

describe("KchatClient.getTeamByName", () => {
    test("calls fetch with correct URL", async () => {
        let capturedUrl = null;
        const originalFetch = globalThis.fetch;
        globalThis.fetch = async (url) => {
            capturedUrl = url;
            return { ok: true, json: async () => ({ id: "team-123" }) };
        };

        const client = new KchatClient("mock-token", "my-team");
        await client.getTeamByName();

        assert.ok(capturedUrl, "fetch was called");
        assert.ok(capturedUrl.includes("my-team"), "URL contains team name");
        assert.ok(capturedUrl.includes("/teams/name/my-team"), "URL contains correct path");

        globalThis.fetch = originalFetch;
    });
});

describe("KchatClient.getChannels", () => {
    test("calls fetch with correct URL", async () => {
        let capturedUrl = null;
        const originalFetch = globalThis.fetch;
        globalThis.fetch = async (url) => {
            capturedUrl = url;
            return { ok: true, json: async () => ({ result: "success", data: [] }) };
        };

        const client = new KchatClient("mock-token", "my-team");
        await client.getChannels(50, 0);

        assert.ok(capturedUrl, "fetch was called");
        assert.ok(capturedUrl.includes("/teams/"), "URL contains teams path");
        assert.ok(capturedUrl.includes("/channels"), "URL contains channels path");
        assert.ok(capturedUrl.includes("per_page=50"), "URL contains per_page");
        assert.ok(capturedUrl.includes("page=0"), "URL contains page");

        globalThis.fetch = originalFetch;
    });
});

describe("KchatClient.getPostForChannel", () => {
    test("defaults to page 0", async () => {
        let capturedUrl = null;
        const originalFetch = globalThis.fetch;
        globalThis.fetch = async (url) => {
            capturedUrl = url;
            return { ok: true, json: async () => ({ posts: {} }) };
        };

        const client = new KchatClient("mock-token", "my-team");
        await client.getPostForChannel("channel-123", 10);

        assert.ok(capturedUrl.includes("/channels/channel-123/posts"), "URL contains posts path");
        assert.strictEqual(new URL(capturedUrl).searchParams.get("per_page"), "10");
        assert.strictEqual(new URL(capturedUrl).searchParams.get("page"), "0");

        globalThis.fetch = originalFetch;
    });

    test("passes requested page to the URL", async () => {
        let capturedUrl = null;
        const originalFetch = globalThis.fetch;
        globalThis.fetch = async (url) => {
            capturedUrl = url;
            return { ok: true, json: async () => ({ posts: {} }) };
        };

        const client = new KchatClient("mock-token", "my-team");
        await client.getPostForChannel("channel-123", 10, 3);

        assert.strictEqual(new URL(capturedUrl).searchParams.get("page"), "3");

        globalThis.fetch = originalFetch;
    });
});

describe("KchatClient.postMessage", () => {
    test("calls correct endpoint with POST", async () => {
        let capturedUrl = null;
        let capturedMethod = null;
        let capturedBody = null;
        const originalFetch = globalThis.fetch;
        globalThis.fetch = async (url, options) => {
            capturedUrl = url;
            capturedMethod = options?.method;
            capturedBody = options?.body;
            return { ok: true, json: async () => ({ id: "post-123" }) };
        };

        const client = new KchatClient("mock-token", "my-team");
        await client.postMessage("channel-123", "Hello world", undefined);

        assert.ok(capturedUrl.includes("/api/v4/posts"), "URL is correct");
        assert.strictEqual(capturedMethod, "POST", "method is POST");
        assert.ok(capturedBody, "body is present");
        const body = JSON.parse(capturedBody);
        assert.strictEqual(body.channel_id, "channel-123");
        assert.strictEqual(body.message, "Hello world");
        assert.strictEqual(body.root_id, undefined);

        globalThis.fetch = originalFetch;
    });
});

describe("KchatClient.getUserByUsername", () => {
    test("calls fetch with a legal username in the path", async () => {
        let capturedUrl = null;
        let fetchCalls = 0;
        const originalFetch = globalThis.fetch;
        globalThis.fetch = async (url) => {
            fetchCalls += 1;
            capturedUrl = url;
            return { ok: true, json: async () => ({ id: "user-123", username: "jdoe" }) };
        };

        try {
            const client = new KchatClient("mock-token", "my-team");
            const user = await client.getUserByUsername("jdoe");

            assert.strictEqual(fetchCalls, 1, "fetch should be called once");
            assert.ok(
                capturedUrl.includes("/users/username/jdoe"),
                "URL should contain the username path"
            );
            assert.strictEqual(user.id, "user-123");
        } finally {
            globalThis.fetch = originalFetch;
        }
    });

    test("accepts legal username characters unchanged", async () => {
        let capturedUrl = null;
        const originalFetch = globalThis.fetch;
        globalThis.fetch = async (url) => {
            capturedUrl = url;
            return { ok: true, json: async () => ({}) };
        };

        try {
            const client = new KchatClient("mock-token", "my-team");
            for (const username of ["jdoe", "first.last", "user_name", "user-123"]) {
                await client.getUserByUsername(username);
                assert.ok(
                    capturedUrl.includes(`/users/username/${username}`),
                    `URL should contain the username ${username} unchanged`
                );
            }
        } finally {
            globalThis.fetch = originalFetch;
        }
    });

    test("rejects path traversal payloads without calling fetch", async () => {
        let fetchCalls = 0;
        const originalFetch = globalThis.fetch;
        globalThis.fetch = async () => {
            fetchCalls += 1;
            return { ok: true, json: async () => ({}) };
        };

        try {
            const client = new KchatClient("mock-token", "my-team");

            await assert.rejects(client.getUserByUsername("../me"), /Invalid username/);
            assert.strictEqual(fetchCalls, 0, "fetch must not be called");
        } finally {
            globalThis.fetch = originalFetch;
        }
    });

    test("rejects invalid usernames without calling fetch", async () => {
        let fetchCalls = 0;
        const originalFetch = globalThis.fetch;
        globalThis.fetch = async () => {
            fetchCalls += 1;
            return { ok: true, json: async () => ({}) };
        };

        try {
            const client = new KchatClient("mock-token", "my-team");

            for (const invalid of ["", "..", "a/b", "John Doe", "..%2Fme", "JDoe", "josé"]) {
                await assert.rejects(client.getUserByUsername(invalid), /Invalid username/);
            }
            assert.strictEqual(fetchCalls, 0, "fetch must not be called");
        } finally {
            globalThis.fetch = originalFetch;
        }
    });
});

describe("KchatClient API errors", () => {
    function mockFetch(handler) {
        const originalFetch = globalThis.fetch;
        const calls = [];
        globalThis.fetch = async (url, options) => {
            calls.push({ url, method: options?.method ?? "GET" });
            return handler(url, options);
        };

        return { calls, restore: () => { globalThis.fetch = originalFetch; } };
    }

    const unauthorized = () => ({
        ok: false,
        status: 401,
        text: async () => JSON.stringify({ message: "Unauthorized" }),
        json: async () => ({ message: "Unauthorized" }),
    });

    const requests = [
        ["getTeamByName", "/teams/name/my-team", (client) => client.getTeamByName()],
        ["getChannels", "/teams/name/my-team", (client) => client.getChannels(50, 0)],
        ["postMessage", "/posts", (client) => client.postMessage("channel-123", "Hello world", undefined)],
        ["addReaction", "/reactions", (client) => client.addReaction("post-123", "thumbsup")],
        ["getPostForChannel", "/channels/channel-123/posts", (client) => client.getPostForChannel("channel-123", 10)],
        ["getPost", "/posts/post-123", (client) => client.getPost("post-123")],
        ["getThread", "/posts/post-123/thread", (client) => client.getThread("post-123")],
        ["getUsers", "/users", (client) => client.getUsers(50, 0)],
        ["getUser", "/users/user-123", (client) => client.getUser("user-123")],
        ["getCurrentUser", "/users/me", (client) => client.getCurrentUser()],
        ["getUserByUsername", "/users/username/jdoe", (client) => client.getUserByUsername("jdoe")],
        ["createDirectChannel", "/channels/direct", (client) => client.createDirectChannel(["user-1", "user-2"])],
    ];

    for (const [name, path, request] of requests) {
        test(`${name} throws the API error on a non-ok response`, async () => {
            const { restore } = mockFetch(unauthorized);

            try {
                const client = new KchatClient("mock-token", "my-team");

                await assert.rejects(
                    request(client),
                    new RegExp(`kChat API error on ${path}.* \\(HTTP 401\\): .*Unauthorized`)
                );
            } finally {
                restore();
            }
        });
    }

    test("getChannels does not list channels when the team lookup fails", async () => {
        const { calls, restore } = mockFetch(unauthorized);

        try {
            const client = new KchatClient("mock-token", "my-team");

            await assert.rejects(client.getChannels(50, 0), /kChat API error on \/teams\/name\/my-team \(HTTP 401\)/);
            assert.strictEqual(calls.length, 1, "only the team lookup should be requested");
        } finally {
            restore();
        }
    });

    test("getChannels throws the API error when the channels listing is rejected", async () => {
        const { calls, restore } = mockFetch((url) => {
            if (url.includes("/teams/name/")) {
                return { ok: true, json: async () => ({ id: "team-123" }) };
            }

            return {
                ok: false,
                status: 403,
                text: async () => JSON.stringify({ message: "This action is unauthorized." }),
                json: async () => ({ message: "This action is unauthorized." }),
            };
        });

        try {
            const client = new KchatClient("mock-token", "my-team");

            await assert.rejects(
                client.getChannels(50, 0),
                /kChat API error on \/teams\/team-123\/channels\?.*\(HTTP 403\)/
            );
            assert.strictEqual(calls.length, 2, "the team lookup and the channels listing should be requested");
        } finally {
            restore();
        }
    });

    test("sendDirectMessage does not post when the direct channel cannot be created", async () => {
        const { calls, restore } = mockFetch((url) => {
            if (url.endsWith("/users/me")) {
                return { ok: true, json: async () => ({ id: "me-123" }) };
            }

            return {
                ok: false,
                status: 400,
                text: async () => JSON.stringify({ id: "api.context.invalid_body_param.app_error" }),
                json: async () => ({ id: "api.context.invalid_body_param.app_error" }),
            };
        });

        try {
            const client = new KchatClient("mock-token", "my-team");

            await assert.rejects(
                client.sendDirectMessage("unknown-user", "Hello"),
                /kChat API error on \/channels\/direct \(HTTP 400\)/
            );
            assert.ok(
                !calls.some((call) => call.url.endsWith("/api/v4/posts")),
                "no message should be posted"
            );
        } finally {
            restore();
        }
    });
});
