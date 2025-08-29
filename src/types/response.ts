import type { User } from "@/types/user";

export type LoginData = Partial<User> & {
    accessToken: string;
    refreshToken: string;
};

export type PaginationData<K extends string, V> = {
    [key in K]: V[];
} & {
    total: number;
    skip: number;
    limit: number;
};