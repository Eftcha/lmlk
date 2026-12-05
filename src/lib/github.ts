import "server-only";

// Creating GitHub issues (the "ToDo" button on the Suggestions page).
// GITHUB_TOKEN: a fine-grained personal access token with access to GITHUB_REPO only, "Issues: Read and write".
// GITHUB_REPO: "owner/name" of the code project; default Eftcha/lmlk.

export const githubRepo = () => process.env.GITHUB_REPO?.trim() || "Eftcha/lmlk";

/** Stops text written by the team from notifying GitHub users: "@name" in an issue pings that person. */
export const noMentions = (s: string) => s.replace(/@(?=[\w-])/g, "@​");

/** Opens an issue; the error messages are meant for the admin who pressed the button. */
export async function createIssue(title: string, body: string): Promise<{ number: number; url: string }> {
  const token = process.env.GITHUB_TOKEN?.trim();
  if (!token) throw new Error("Tellbook is not connected to GitHub yet: GITHUB_TOKEN is missing from Railway's Variables.");
  const repo = githubRepo();

  let res: Response;
  try {
    const api = process.env.GITHUB_API_URL?.trim().replace(/\/+$/, "") || "https://api.github.com"; // for local tests
    res = await fetch(`${api}/repos/${repo}/issues`, {
      method: "POST",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "Tellbook",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ title, body }),
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
  } catch {
    throw new Error("Could not reach GitHub. Try again in a minute.");
  }
  if (res.status === 401) throw new Error("GitHub did not accept Tellbook's key (GITHUB_TOKEN): it may have expired. Make a new one.");
  if (res.status === 403 || res.status === 404) {
    throw new Error(`Tellbook's GitHub key cannot create issues in ${repo}. It needs access to that project with "Issues: Read and write".`);
  }
  if (res.status === 410) throw new Error(`Issues are turned off in the GitHub project ${repo}.`);
  if (!res.ok) throw new Error(`GitHub did not create the issue (error ${res.status}). Try again later.`);
  const json = (await res.json()) as { number: number; html_url: string };
  return { number: json.number, url: json.html_url };
}
