// Preloaded with `node --import` so that every kChat API call is answered
// the way the API answers an invalid or expired token.
globalThis.fetch = async () => new Response(
    JSON.stringify({ message: "Unauthorized" }),
    { status: 401, headers: { "Content-Type": "application/json" } },
);
