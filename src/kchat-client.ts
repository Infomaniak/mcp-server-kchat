export const USERNAME_PATTERN = /^(?=.*[a-z0-9_-])[a-z0-9._-]+$/;

export class KchatClient {
    private readonly token: string;
    private readonly teamName: string;
    private readonly headers: { Authorization: string; "Content-Type": string, "User-Agent": string };

    constructor(token: string, teamName: string) {
        this.token = token;
        this.teamName = teamName;
        this.headers = {
            Authorization: `Bearer ${this.token}`,
            "Content-Type": "application/json",
            "User-Agent": "kChat MCP Server"
        };
    }

    private async request(path: string, init: RequestInit = {}): Promise<any> {
        const response = await fetch(
            `https://${this.teamName}.kchat.infomaniak.com/api/v4${path}`,
            {headers: this.headers, ...init},
        );

        if (!response.ok) {
            const body = (await response.text()).slice(0, 500);
            throw new Error(`kChat API error on ${path} (HTTP ${response.status}): ${body}`);
        }

        return response.json();
    }

    async getTeamByName(): Promise<any> {
        return this.request(`/teams/name/${this.teamName}`);
    }

    async getChannels(limit: number, page: number): Promise<any> {
        const params = new URLSearchParams({
            per_page: Math.min(limit, 100).toString(),
            page: page.toString()
        });

        const team = await this.getTeamByName();

        return this.request(`/teams/${team.id}/channels?${params}`);
    }

    async postMessage(channel_id: string, text: string, thread_id: string | undefined): Promise<any> {
        return this.request("/posts", {
            method: "POST",
            body: JSON.stringify({
                channel_id,
                root_id: thread_id,
                message: text,
            })
        });
    }

    async addReaction(post_id: string, emoji_name: string): Promise<any> {
        return this.request("/reactions", {
            method: "POST",
            body: JSON.stringify({
                post_id,
                emoji_name
            })
        });
    }

    async getPostForChannel(channel_id: string, limit: number, page: number = 0): Promise<any> {
        const params = new URLSearchParams({
            per_page: Math.min(limit, 100).toString(),
            page: page.toString()
        });

        return this.request(`/channels/${channel_id}/posts?${params}`);
    }

    async getPost(post_id: string): Promise<any> {
        return this.request(`/posts/${post_id}`);
    }

    async getThread(thread_id: string): Promise<any> {
        return this.request(`/posts/${thread_id}/thread`);
    }

    async getUsers(limit: number, page: number): Promise<any> {
        const params = new URLSearchParams({
            per_page: Math.min(limit, 100).toString(),
            page: page.toString()
        });

        return this.request(`/users?${params}`);
    }

    async getUser(user_id: string): Promise<any> {
        return this.request(`/users/${user_id}`);
    }

    async getCurrentUser(): Promise<any> {
        return this.request("/users/me");
    }

    async getUserByUsername(username: string): Promise<any> {
        if (!USERNAME_PATTERN.test(username)) {
            throw new Error("Invalid username");
        }

        return this.request(`/users/username/${encodeURIComponent(username)}`);
    }

    async createDirectChannel(userIds: [string, string]): Promise<any> {
        return this.request("/channels/direct", {
            method: "POST",
            body: JSON.stringify(userIds)
        });
    }

    async sendDirectMessage(to_user_id: string, text: string): Promise<any> {
        const currentUser = await this.getCurrentUser();
        const channel = await this.createDirectChannel([currentUser.id, to_user_id]);
        return this.postMessage(channel.id, text, undefined);
    }
}
