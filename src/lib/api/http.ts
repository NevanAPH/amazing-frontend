import axios from "axios";

import { UnauthorizedError } from "@/lib/errors/http";

import type { LoginData, PaginationData } from "@/types/response";
import type { User } from "@/types/user";
import type { Product, DeletedProduct } from "@/types/product";
import type { GetNestedType, NestedKeyOf } from "@/types";

const api = axios.create({
    baseURL: "https://dummyjson.com"
});
api.interceptors.request.use(async (config) => {
    // Check if token is expired and refresh
    if (Token.isExpired()) {
        const refreshToken = Token.getRefreshToken();
        if (refreshToken) {
            try {
                await Auth.refresh();
            } catch (error) {
                Token.delete();
                return Promise.reject(error);
            }
        }
    }
    
    const token = Token.get();
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});
api.interceptors.response.use(
    (response) => response,
    async (error) => {
        if (error.response && error.response.status === 401) {
            const refreshToken = Token.getRefreshToken();
            if (refreshToken) {
                try {
                    await Auth.refresh();
                    
                    // Retry the request
                    const newToken = Token.get();
                    error.config.headers.Authorization = `Bearer ${newToken}`;
                    return axios.request(error.config);
                } catch (refreshError) {
                    Token.delete();
                    throw new UnauthorizedError("Session expired. Please login again.");
                }
            } else {
                Token.delete();
                throw new UnauthorizedError("Authentication required. Please login.");
            }
        }
        return Promise.reject(error);
    }
);

export class Token {
    public static get(): string|null {
        return localStorage.getItem("@crud-sess/token");
    }

    public static getRefreshToken(): string|null {
        return localStorage.getItem("@crud-sess/refresh-token");
    }

    public static getExpiresAt(): number|null {
        const expiresAt = localStorage.getItem("@crud-sess/expires-at");
        return expiresAt ? parseInt(expiresAt, 10) : null;
    }

    public static isExpired(): boolean {
        const expiresAt = this.getExpiresAt();
        if (!expiresAt) return false;
        return Date.now() >= expiresAt;
    }

    public static setTokens(accessToken: string, refreshToken: string, expiresInMins: number = 60): void {
        const expiresAt = Date.now() + (expiresInMins * 60 * 1000);
        localStorage.setItem("@crud-sess/token", accessToken);
        localStorage.setItem("@crud-sess/refresh-token", refreshToken);
        localStorage.setItem("@crud-sess/expires-at", expiresAt.toString());
    }

    public static delete(): void {
        localStorage.removeItem("@crud-sess/token");
        localStorage.removeItem("@crud-sess/refresh-token");
        localStorage.removeItem("@crud-sess/expires-at");
    }
}

export class Auth {
    public static async login(username: string, password: string): Promise<LoginData> {
        const { data } = await api.post<LoginData>("/auth/login", {
            username,
            password,
            expiresInMins: 60,
        });
        Token.setTokens(data.accessToken, data.refreshToken, 60);
        return data;
    }

    public static async me(): Promise<User> {
        const { data } = await api.get<User>("/auth/me");
        return data;
    }

    public static async refresh(): Promise<LoginData> {
        const { data } = await api.post<LoginData>("/auth/refresh", {
            refreshToken: Token.getRefreshToken(),
            expiresInMins: 60,
        });
        Token.setTokens(data.accessToken, data.refreshToken, 60);
        return data;
    }
}

export class Users {
    public static async list(limit: number = 20, skip: number = 0): Promise<PaginationData<'users', User>> {
        const { data } = await api.get<PaginationData<'users', User>>(`/users?limit=${limit}&skip=${skip}`);
        return data;
    }

    public static async show(id: number): Promise<User> {
        const { data } = await api.get<User>(`/users/${id}`);
        return data;
    }

    public static async filter<K extends NestedKeyOf<User>>(
        key: K, 
        value: GetNestedType<User, K>, 
        limit: number = 20, 
        skip: number = 0
    ): Promise<PaginationData<'users', User>> {
        const { data } = await api.get<PaginationData<'users', User>>(
            `/users/filter?key=${key}&value=${encodeURIComponent(String(value))}&limit=${limit}&skip=${skip}`
        );
        return data;
    }

    public static async search(
        query: string, 
        limit: number = 20, 
        skip: number = 0
    ): Promise<PaginationData<'users', User>> {
        const { data } = await api.get<PaginationData<'users', User>>(
            `/users/search?q=${encodeURIComponent(query)}&limit=${limit}&skip=${skip}`
        );
        return data;
    }
}

export class Products {
    public static async list(limit: number = 20, skip: number = 0): Promise<PaginationData<'products', Product>> {
        const { data } = await api.get<PaginationData<'products', Product>>(`/products?limit=${limit}&skip=${skip}`);
        return data;
    }

    public static async show(id: number): Promise<Product> {
        const { data } = await api.get<Product>(`/products/${id}`);
        return data;
    }

    public static async filter<K extends NestedKeyOf<Product>>(
        key: K, 
        value: GetNestedType<Product, K>, 
        limit: number = 20, 
        skip: number = 0
    ): Promise<PaginationData<'products', Product>> {
        const { data } = await api.get<PaginationData<'products', Product>>(
            `/products/filter?key=${key}&value=${encodeURIComponent(String(value))}&limit=${limit}&skip=${skip}`
        );
        return data;
    }

    public static async search(
        query: string, 
        limit: number = 20, 
        skip: number = 0
    ): Promise<PaginationData<'products', Product>> {
        const { data } = await api.get<PaginationData<'products', Product>>(
            `/products/search?q=${encodeURIComponent(query)}&limit=${limit}&skip=${skip}`
        );
        return data;
    }

    public static async add(productData: Omit<Product, 'id' | 'meta'>): Promise<Product> {
        const { data } = await api.post<Product>('/products/add', productData);
        return data;
    }

    public static async update(id: number, productData: Partial<Omit<Product, 'id' | 'meta'>>): Promise<Product> {
        const { data } = await api.put<Product>(`/products/${id}`, productData);
        return data;
    }

    public static async delete(id: number): Promise<DeletedProduct> {
        const { data } = await api.delete<DeletedProduct>(`/products/${id}`);
        return data;
    }
}

export default api;