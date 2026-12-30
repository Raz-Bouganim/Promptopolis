import { describe, expect, it } from "vitest";
import { sharesWork } from "../shared-work.ts";

const shares = (command: string): boolean => sharesWork("Bash", { command });

describe("sharesWork", () => {
  it("recognizes a push however it is written", () => {
    for (const command of [
      "git push",
      "git push --force-with-lease origin HEAD:main",
      "npm test && git push",
      "git commit -m x; git push",
      "cd app && git -C ../lib push origin main",
      "git -c http.extraHeader=x push",
      "GIT_SSH_COMMAND='ssh -i k' git push",
      "sudo /usr/bin/git push",
      'bash -c "git push"',
      "echo $(git push)",
      "git 'push' origin",
      "gi\\t pu\\sh",
      "git subtree push --prefix dist origin gh-pages",
      "git lfs push origin main",
      "git send-pack origin main",
      "git -c alias.log=push log",
      "git rebase --exec 'git push' main",
      "jj git push",
      "hg push",
      "echo 'git push' | sh",
      "xargs git push < remotes",
      "git-push origin",
      "g=push; git $g",
      "git -C lib $(echo push)",
    ]) {
      expect(shares(command), command).toBe(true);
    }
  });

  it("asks when it can't read a command that mentions a push", () => {
    expect(shares("(git push)")).toBe(true);
    expect(shares("f() { git push; }; f")).toBe(true);
    expect(shares("(gh pr view 1; gh pr merge 1)")).toBe(true);
    expect(shares("(npm publish)")).toBe(true);
    expect(shares("(npm test)")).toBe(false);
  });

  it("recognizes GitHub's own ways to send or merge work", () => {
    for (const command of [
      "gh pr create --fill",
      "gh pr merge 12 --squash",
      "gh -R o/r pr merge 12",
      "gh repo sync",
      "gh release create v1",
      "gh api -X PUT repos/o/r/pulls/12/merge",
      "gh api repos/o/r/pulls -f title=x",
      "glab mr merge 12",
    ]) {
      expect(shares(command), command).toBe(true);
    }
    expect(shares("gh pr view 12")).toBe(false);
    expect(shares("gh pr checks")).toBe(false);
    expect(shares("gh api repos/o/r/pulls/12")).toBe(false);
  });

  it("recognizes any other change on GitHub, but not reading", () => {
    for (const command of [
      "gh repo delete o/r --yes",
      "gh repo edit --visibility public",
      "gh secret set TOKEN",
      "gh workflow run deploy.yml",
      "gh -R o/r issue comment 3 -b hi",
      "bash -c 'gh gist create notes.md'",
      "gh made-up subcommand",
    ]) {
      expect(shares(command), command).toBe(true);
    }
    for (const command of [
      "gh run view 12 --log",
      "gh --repo o/r pr list",
      "gh search issues push",
      "gh auth status",
      "gh pr",
      "gh --version",
    ]) {
      expect(shares(command), command).toBe(false);
    }
  });

  it("recognizes publishing and deploying", () => {
    for (const command of [
      "npm publish --access public",
      "pnpm -r publish",
      "npm run deploy:prod",
      "yarn release",
      "npm test && cargo publish",
      "docker push o/image",
      "docker compose push",
      "npx vercel --prod",
      "vercel",
      "gcloud run deploy api",
      "terraform apply -auto-approve",
      "sudo kubectl delete pod api",
      "bash -c 'twine upload dist/*'",
    ]) {
      expect(shares(command), command).toBe(true);
    }
    for (const command of [
      "npm install vercel",
      "npm test -- deploy.test.ts",
      "npm run build",
      "npm run predeploy-check",
      "docker build .",
      "vercel dev",
      "terraform plan",
      "kubectl get pods",
      "cat docs/publish",
      "ls deploy",
      "cp vercel.json deploy/",
      'git commit -m "npm publish on release"',
    ]) {
      expect(shares(command), command).toBe(false);
    }
  });

  it("leaves local work alone", () => {
    for (const command of [
      "git status",
      "git stash push -m wip",
      'git commit -m "Ask before every push"',
      "git commit -m \"$(cat <<'EOF'\nAsk before a git push\nEOF\n)\"",
      "git log --grep push",
      "git checkout feature/push-alerts",
      "git diff origin/main",
      'grep -rn "git push" docs',
      "node -e \"const a = []; a.push('git')\"",
      "npm run build",
    ]) {
      expect(shares(command), command).toBe(false);
    }
  });

  it("recognizes connector tools, and a command given to any tool", () => {
    expect(sharesWork("mcp__github__push_files", {})).toBe(true);
    expect(sharesWork("mcp__github__merge_pull_request", {})).toBe(true);
    expect(sharesWork("mcp__vercel__deploy_to_vercel", {})).toBe(true);
    expect(sharesWork("mcp__github__get_issue", {})).toBe(false);
    expect(sharesWork("Monitor", { command: "git push" })).toBe(true);
    expect(sharesWork("Edit", { file_path: "push.ts" })).toBe(false);
    expect(sharesWork("Bash", {})).toBe(false);
  });
});
