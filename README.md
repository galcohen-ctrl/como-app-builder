# Como App Builder prototype

A clickable prototype of the Como App Builder, the tool restaurant merchants use to build their loyalty app. It covers three use cases, each with its own link. All merchant and Member data is made up. The editor draft starts over on reload; uploaded image originals and the first-app artwork handoff are retained locally in your browser. The store launch page remembers progress in your browser until you press **Reset**.

## The three use cases

| Use case | Link | Where it stands |
|---|---|---|
| **1. Create my app for the first time** | [Open](https://galcohen-ctrl.github.io/como-app-builder/) | Almost done. Setup questions, a private draft, then a guided walk through each screen to Review & submit. |
| **2. Edit an existing app** | [Open](https://galcohen-ctrl.github.io/como-app-builder/?flow=edit) | Opens the complete Velvet Bistro example in Full editor. Review & submit ends in "Continue to update". |
| **3. Submit to the App Store and Google Play** | [Open](https://galcohen-ctrl.github.io/como-app-builder/?flow=submit) | The store launch page for a first app: store accounts, store page and icon, access for Como, then Send to Como and the status tracker. The **Operations** switch shows Como's SmallTool side. |

In use case 1, "Continue to app submission" on Review & submit opens the same launch page with your app's name. `?flow=review` opens a complete first app at Review & submit. The old `?existing=1` link still opens use case 2.

To edit the app you just created, choose **Full editor** in the same tab. Guided setup and Full editor share the draft, Branding and the screen controls. Full editor lets you go straight to any screen without the walkthrough. **Menu bar** changes the tabs. **My account** stays editable even without a tab. On Home, use **Change Home layout in Branding** to switch headers and return to your sections.

In Full editor, drag a tab by its grip in the left rail, or focus the grip and press Alt+Up or Alt+Down. Hover the row or tab to its rename button, then press Enter to start editing. Enter saves and Escape cancels. The phone and guided setup follow the same tab order and names. For nested edits, the second panel keeps the list, the third shows the selected page or section, and the fourth edits an item.

Whether you arrive from **Review & submit** or the [direct submission link](https://galcohen-ctrl.github.io/como-app-builder/?flow=submit), **Build my checklist** uses three answers (Apple, Google Play and D-U-N-S) to choose a starting point and show the relevant guides. An existing account still needs confirmation and an invite. **See all 6 steps** uses the standard checklist. Neither action submits the app. Choose **Demo views → Operations** to look up a business or open a recent submission. Try **Alder Table**: Apple is verifying the business, while Google Play is ready for Ops. **Application data** shows the merchant's project ID and store artwork. **Process status** separates store progress from the internal job. Firebase checks and technical process updates are simulated in this browser; they never call a provider, run a build, or publish an app.

For a new Google Play account, choose **Continue to verification** after the D-U-N-S check. For an existing account, choose **Google needs something from us** to open the same illustrated guide without repeating signup. The prototype relies on the merchant to report verification; viewing the guide never unlocks the invitation. The four invitation illustrations use fictional data. Confirm the email and minimum permissions with the submission team before sending a real invitation.

On **Store page → Custom store media**, add optional screenshots for each store, or an App Store header and search result image or video. The browser checks basic file properties. The submission team still needs to check device sizes, video frame rates and safe areas against [Apple’s specifications](https://developer.apple.com/help/app-store-connect/reference/app-information/creative-assets-specifications) and [Google Play requirements](https://support.google.com/googleplay/android-developer/answer/9866151).

**Demo views → Operations → All submissions** searches by business name, business ID or request ID. **Files** opens the snapshot saved at **Send to Como**. Individual downloads and the ZIP remain available after status changes and draft resets. Older demo requests use **Open intake** for their current files. This is local browser storage, not a shared service: clearing site data removes the snapshots. Use fictional data only.

## Fit images in the Builder

Still-image uploads apply an optimized centered fit immediately. Choose **Adjust** on the phone image, or **Auto-fit** / **Adjust on phone** beside the image field, to work directly on the real preview frame with nearby controls. There is no blocking image modal. Drag and zoom, then save; Cancel leaves the current image unchanged. Cards, image banners, Rewards images, reels, content-page photos, Branding and app-opening images share this tool. The store page uses it for the app icon and Google Play banner too, with controls alongside its artwork preview.

- Recommendations follow the rendered image slot. Small originals remain usable with a plain "too small, will look blurry" warning; fitting cannot restore missing detail.
- App images are resized without upscaling and exported as compressed JPEGs; logos retain transparency as PNGs. Store icons are opaque 1024 × 1024 PNGs and Google Play banners are 1024 × 500 JPEGs.
- Originals are kept separately in browser IndexedDB, not in the public repository. Reopening an adjustment uses the original rather than repeatedly cropping the last export. Browser storage must be available; failed uploads show an error, and failed adjustments keep their controls open with an error.
- Reel videos and animated app-opening GIFs keep their motion. Ordering-provider images, help attachments and review-comment screenshots are not merchant artwork and are not cropped.
- The selected artwork reaches the existing draft, review and submission paths. Editor adjustment controls and warning badges are removed from Member review snapshots. This is a local prototype workflow, not a production asset-storage service.
- The first-app handoff carries its logo, colours and still app-opening artwork into generated store assets. Store screenshots are still illustrative demo pictures, not captures of the selected app.

## Leave a comment

1. Open the live link and click **Add comment** (bottom right).
2. Click the spot you want to comment on.
3. Type your comment. To add a screenshot, copy it and press **⌘V** in the comment box (up to 3). On a Mac, ⌘⇧⌃4 copies part of the screen.
4. Click **Submit**. The comment is pinned to that spot and saved as an issue in this repo.

**Hide comments** shows the screen without pins. **Refresh** loads new comments from other people. Comments also work in the first-submission checklist, its dialogs, and the Operations demo. Pins stay on the launch step or dialog where they were placed.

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
- The standalone launch page uses the same overlay. `npm run dev` and `npm run build` first build its `public/submit/review-tools/` assets; run `npm run comments:build` to refresh them after editing the overlay during a dev session.
- New comments go through a small Google Apps Script relay ([comment-relay/Code.gs](comment-relay/Code.gs)). The relay holds the GitHub token, so reviewers only type their name. Screenshots are saved to the `data` branch, which doesn't trigger a new deploy.
- `npm run comments:pull` downloads open comments and their screenshots into `review-comments/` (ignored by git), so you can work through feedback.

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
  submit/         the store launch page (use case 3): one static HTML page with its CSS, guide pictures and videos
comment-relay/    Google Apps Script relay for comments
scripts/          comment download
```

Some internal names are left over from the first experiment: the `src/experiment/` folder and the `bridge-*` ids and classes. They'll be renamed in a later cleanup.

## Working together

- `main` is what the live link shows. Push small changes often, or open a pull request when you want a review first.
- Run `git pull` before you start, so you build on the latest version.
- The use-case links work locally too, for example http://127.0.0.1:5290/?flow=edit. Locally, open the launch page as http://127.0.0.1:5290/submit/index.html.
