export const offline = false;
export const home = "/";
export const replayStart = "/?mode=replay";
export function send(path: string, body: object) {
  return fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-batch-demo": "1" },
    body: JSON.stringify(body),
  });
}
