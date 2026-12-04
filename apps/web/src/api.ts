import { auth } from "./firebase";
const base = import.meta.env.VITE_API_URL || "http://localhost:8080";
export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const user = auth.currentUser;
  if (!user) throw new Error("Bạn cần đăng nhập trước.");
  const token = await user.getIdToken();
  const response = await fetch(`${base}/api${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...(options.headers || {}) }
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || `API error ${response.status}`);
  }
  if (response.status === 204) return undefined as T;
  return response.json();
}
