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

    private async parseResponse(response: Response, action: string): Promise<any> {
        if (!response.ok) {
            throw new Error(`Something went wrong during ${action} (HTTP ${response.status}): ${await response.text()}`);
        }

        return response.json();
    }

    async getTeamByName(): Promise<any> {
        const response = await fetch(
            `https://${this.teamName}.kchat.infomaniak.com/api/v4/teams/name/${this.teamName}`,
            {headers: this.headers},
        );

        return this.parseResponse(response, "team retrieval");
    }

    async getChannels(limit: number, page: number): Promise<any> {
        const params = new URLSearchParams({
            per_page: Math.min(limit, 100).toString(),
            page: page.toString()
        });

        const team = await this.getTeamByName();

        const response = await fetch(
            `https://${this.teamName}.kchat.infomaniak.com/api/v4/teams/${team.id}/channels?${params}`,
            {headers: this.headers},
        );

        return this.parseResponse(response, "channels listing");
    }

    async postMessage(channel_id: string, text: string, thread_id: string | undefined): Promise<any> {
        const response = await fetch(
            `https://${this.teamName}.kchat.infomaniak.com/api/v4/posts`,
            {
                headers: this.headers,
                method: "POST",
                body: JSON.stringify({
                    channel_id,
                    root_id: thread_id,
                    message: text,
                })
            },
        );

        return this.parseResponse(response, "message posting");
    }

    async addReaction(post_id: string, emoji_name: string): Promise<any> {
        const response = await fetch(
            `https://${this.teamName}.kchat.infomaniak.com/api/v4/reactions`,
            {
                headers: this.headers,
                method: "POST",
                body: JSON.stringify({
                    post_id,
                    emoji_name
                })
            },
        );

        return this.parseResponse(response, "reaction creation");
    }

    async getPostForChannel(channel_id: string, limit: number, page: number = 0): Promise<any> {
        const params = new URLSearchParams({
            per_page: Math.min(limit, 100).toString(),
            page: page.toString()
        });

        const response = await fetch(
            `https://${this.teamName}.kchat.infomaniak.com/api/v4/channels/${channel_id}/posts?${params}`,
            {
                headers: this.headers
            },
        );

        return this.parseResponse(response, "channel history retrieval");
    }

    async getPost(post_id: string): Promise<any> {
        const response = await fetch(
            `https://${this.teamName}.kchat.infomaniak.com/api/v4/posts/${post_id}`,
            {
                headers: this.headers
            },
        );

        return this.parseResponse(response, "message retrieval");
    }

    async getThread(thread_id: string): Promise<any> {
        const response = await fetch(
            `https://${this.teamName}.kchat.infomaniak.com/api/v4/posts/${thread_id}/thread`,
            {
                headers: this.headers
            },
        );

        return this.parseResponse(response, "thread retrieval");
    }

    async getUsers(limit: number, page: number): Promise<any> {
        const params = new URLSearchParams({
            per_page: Math.min(limit, 100).toString(),
            page: page.toString()
        });

        const response = await fetch(
            `https://${this.teamName}.kchat.infomaniak.com/api/v4/users?${params}`,
            {
                headers: this.headers
            },
        );

        return this.parseResponse(response, "users listing");
    }

    async getUser(user_id: string): Promise<any> {
        const response = await fetch(
            `https://${this.teamName}.kchat.infomaniak.com/api/v4/users/${user_id}`,
            {
                headers: this.headers
            },
        );

        return this.parseResponse(response, "user retrieval");
    }

    async getCurrentUser(): Promise<any> {
        const response = await fetch(
            `https://${this.teamName}.kchat.infomaniak.com/api/v4/users/me`,
            {
                headers: this.headers
            },
        );

        return this.parseResponse(response, "current user retrieval");
    }

    async getUserByUsername(username: string): Promise<any> {
        if (!USERNAME_PATTERN.test(username)) {
            throw new Error("Invalid username");
        }

        const response = await fetch(
            `https://${this.teamName}.kchat.infomaniak.com/api/v4/users/username/${encodeURIComponent(username)}`,
            {
                headers: this.headers
            },
        );

        return this.parseResponse(response, "user retrieval");
    }

    async createDirectChannel(userIds: [string, string]): Promise<any> {
        const response = await fetch(
            `https://${this.teamName}.kchat.infomaniak.com/api/v4/channels/direct`,
            {
                headers: this.headers,
                method: "POST",
                body: JSON.stringify(userIds)
            },
        );

        return this.parseResponse(response, "direct channel creation");
    }

    async sendDirectMessage(to_user_id: string, text: string): Promise<any> {
        try {
            const currentUser = await this.getCurrentUser();
            const channel = await this.createDirectChannel([currentUser.id, to_user_id]);
            const response = await this.postMessage(channel.id, text, undefined);
            return response;
        } catch (error) {
            throw new Error(`Failed to send direct message: ${error}`);
        }
    }
}
