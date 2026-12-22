export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function readable(detail) {
  if (typeof detail === "string") return detail;
  const first = Array.isArray(detail) && detail[0];
  if (!first) return "Something went wrong. Please try again.";
  const field = String(first.loc?.at(-1) ?? "").replaceAll("_", " ");
  return `Check ${field || "the form"}: ${first.msg.replace("Value error, ", "")}`;
}

async function send(method, path, body) {
  const isFiles = body instanceof FormData;
  let answer;
  try {
    answer = await fetch(`/api${path}`, {
      method,
      headers: body && !isFiles ? { "Content-Type": "application/json" } : undefined,
      body: isFiles ? body : body && JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Can't reach the server. Check your connection.");
  }
  if (answer.status === 204) return null;
  const data = await answer.json().catch(() => ({}));
  if (!answer.ok) throw new ApiError(answer.status, readable(data.detail));
  return data;
}

export const api = {
  get: (path) => send("GET", path),
  post: (path, body) => send("POST", path, body),
  put: (path, body) => send("PUT", path, body),
  patch: (path, body) => send("PATCH", path, body),
  delete: (path) => send("DELETE", path),
  upload(itemId, files) {
    const form = new FormData();
    for (const file of files) form.append("files", file);
    return send("POST", `/items/${itemId}/images`, form);
  },
};
