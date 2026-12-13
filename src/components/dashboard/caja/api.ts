export async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, {
    cache: "no-store",
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((d as { error?: string }).error || "Error de conexión");
  return d as T;
}

export const enviar = <T,>(url: string, metodo: "POST" | "PUT" | "PATCH", cuerpo: unknown) =>
  api<T>(url, { method: metodo, body: JSON.stringify(cuerpo) });