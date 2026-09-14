import { createHash, timingSafeEqual } from "node:crypto";

export function adminAuthConfigured(): boolean {
  const username = process.env.VISITOR_ANALYTICS_ADMIN_USERNAME;
  const password = process.env.VISITOR_ANALYTICS_ADMIN_PASSWORD;
  return Boolean(username && !username.includes(":") && password && password.length >= 8);
}

export function isVisitorAdmin(request: Request): boolean {
  if (!adminAuthConfigured()) return false;
  const authorization = request.headers.get("authorization");
  if (!authorization || authorization.length > 4096) return false;
  const match = /^Basic ([A-Za-z0-9+/]+={0,2})$/i.exec(authorization);
  if (!match) return false;
  const decoded = Buffer.from(match[1], "base64").toString("utf8");
  const separator = decoded.indexOf(":");
  if (separator < 1) return false;
  const digest = (value: string) => createHash("sha256").update(value).digest();
  const usernameMatches = timingSafeEqual(
    digest(decoded.slice(0, separator)),
    digest(process.env.VISITOR_ANALYTICS_ADMIN_USERNAME!)
  );
  const passwordMatches = timingSafeEqual(
    digest(decoded.slice(separator + 1)),
    digest(process.env.VISITOR_ANALYTICS_ADMIN_PASSWORD!)
  );
  return usernameMatches && passwordMatches;
}
