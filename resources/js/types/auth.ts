export type User = {
    id: number;
    is_active: boolean;
    must_change_password: boolean;
    username: string;
    name: string;
    email: string;
    [key: string]: unknown;
};

export type Auth = {
    user: User;
    role: string | null;
    can: Record<string, boolean>;
};
