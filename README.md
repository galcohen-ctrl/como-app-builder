# Como App Builder prototype

A clickable prototype of the Como App Builder, the tool restaurant merchants use to build their loyalty app. It covers three use cases, each with its own link. All merchant and Member data is made up. Nothing is saved, so a reload starts over.

## The three use cases

| Use case | Link | Where it stands |
|---|---|---|
| **1. Create my app for the first time** | [Open](https://galcohen-ctrl.github.io/como-app-builder/) | Almost done. Setup questions, a private draft, then a guided walk through each screen to Review & submit. |
| **2. Edit an existing app** | [Open](https://galcohen-ctrl.github.io/como-app-builder/?flow=edit) | Starting point: the full editor on a complete app. Review & submit ends in "Continue to update". The editing experience is the next design focus. |
| **3. Submit to the App Store and Google Play** | [Open](https://galcohen-ctrl.github.io/como-app-builder/?flow=submit) | Starts at Review & submit on a complete first app. The submission steps after "Continue to app submission" are still to design. |

The old `?existing=1` link still opens use case 2.

## Leave a comment

1. Open the live link and click **Add comment** (bottom right).
2. Click the spot you want to comment on.
3. Type your comment. To add a screenshot, copy it and press **⌘V** in the comment box (up to 3). On a Mac, ⌘⇧⌃4 copies part of the screen.
4. Click **Submit**. The comment is pinned to that spot and saved as an issue in this repo.

**Hide comments** shows the screen without pins. **Refresh** loads new comments from other people.

## Run it on your Mac

You need Node 22.

```bash
npm install
npm run dev     # http://127.0.0.1:5290/
npm run build   # production build in dist/
```

## How publishing works

Every push to `main` builds the app with Vite and publishes it to the live link ([deploy-pages.yml](.github/workflows/deploy-pages.yml)). It takes about a minute. You can follow progress in the **Actions** tab.

## How comments work

- Each comment is a GitHub issue titled `[APP-BUILDER] …`. The overlay in [src/comments/](src/comments/) reads open issues through GitHub's public API, so reviewers don't need a GitHub account to see comments. Close an issue to remove its pin.
- New comments go through a small Google Apps Script relay ([comment-relay/Code.gs](comment-relay/Code.gs)). The relay holds the GitHub token, so reviewers only type their name. Screenshots are saved to the `data` branch, which doesn't trigger a new deploy.
- Until the relay is set up (`relayUrl` is empty in [src/comments/config.js](src/comments/config.js)), the overlay asks each reviewer to paste their own GitHub token.
- `npm run comments:pull` downloads open comments and their screenshots into `review-comments/` (ignored by git), so you can work through feedback.

### Set up the comment relay (one time)

1. **Token:** on GitHub, go to Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token.
   - Repository access: Only select repositories → `como-app-builder`.
   - Permissions: Issues: Read and write. Contents: Read and write.
2. **Script:** at [script.google.com](https://script.google.com), create a new project and replace its code with [comment-relay/Code.gs](comment-relay/Code.gs).
3. **Secret:** Project Settings → Script Properties → add `GITHUB_TOKEN` with the token from step 1.
4. **Deploy:** Deploy → New deployment → Web app. Execute as: Me. Who has access: **Anyone**, not "Anyone within comosense.com". Authorize it, then copy the Web app URL (it ends in `/exec`). If your comosense.com account doesn't offer **Anyone**, do steps 2–4 in a personal Google account instead.
5. **Check:** open the URL in a private browser window. You should see `{"ok":true,"service":"como-app-builder comment relay",...}`. If you see a Google sign-in page, the relay isn't public yet, and every comment will fail.
6. **Connect:** paste that URL as `relayUrl` in [src/comments/config.js](src/comments/config.js), then commit and push.

Never put the token in this repo. GitHub automatically cancels tokens it finds in public repos.

## Project structure

```text
src/
  main.jsx        entry point: mounts the app and the comment overlay
  App.jsx         app shell
  experiment/     the guided flow: setup questions, guided walks, Review & submit, use-case links
  prototype/      the App Builder editor: branding, Home, rewards, ordering, pages, languages
  components/     React shells for the editor panels and the phone preview
  templates/      editor and phone HTML
  styles/         editor and phone CSS
  data/           sample menu and ordering data
  app/            comment anchors for editor elements
  comments/       review comments (GitHub issues)
public/           font catalog, menu reels, guided-flow images
comment-relay/    Google Apps Script relay for comments
scripts/          comment download
```

Some internal names are left over from the first experiment: the `src/experiment/` folder and the `bridge-*` ids and classes. They'll be renamed in a later cleanup.

## Working together

- `main` is what the live link shows. Push small changes often, or open a pull request when you want a review first.
- Run `git pull` before you start, so you build on the latest version.
- The use-case links work locally too, for example http://127.0.0.1:5290/?flow=edit.
