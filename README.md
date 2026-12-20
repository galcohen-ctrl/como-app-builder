# Como App Builder prototype

A clickable prototype of the Como App Builder, the tool restaurant merchants use to build their loyalty app. It covers three use cases, each with its own link. All merchant and Member data is made up. The editor draft starts over on reload; uploaded image originals and the first-app artwork handoff are retained locally in your browser. The store launch page remembers progress in your browser until you press **Reset**.

## The three use cases

| Use case | Link | Where it stands |
|---|---|---|
| **1. Create my app for the first time** | [Open](https://galcohen-ctrl.github.io/como-app-builder/) | Almost done. Setup questions, a private draft, then a guided walk through each screen to Review & submit. |
| **2. Edit an existing app** | [Open](https://galcohen-ctrl.github.io/como-app-builder/?flow=edit) | Opens the complete Velvet Bistro example in Full editor. Review & submit ends in "Continue to update". |
| **3. Submit to the App Store and Google Play** | [Open](https://galcohen-ctrl.github.io/como-app-builder/?flow=submit) | First submission: Accounts & access → Store page → Plan your launch → Review & send. After sending, switch between **Operations** and **Merchant view**. |

In use case 1, **Continue to app submission** on Review & submit carries the app's name, screen preview and available design assets into the launch page. `?flow=review` opens a complete first app at Review & submit. The old `?existing=1` link still opens use case 2.

To edit the app you just created, choose **Full editor** in the same tab. Guided setup and Full editor share the draft, Branding and the screen controls. Full editor lets you go straight to any screen without the walkthrough. **Menu bar** changes the tabs. **My account** stays editable even without a tab. On Home, use **Change Home layout in Branding** to switch headers and return to your sections.

In Full editor, drag a tab by its grip in the left rail, or focus the grip and press Alt+Up or Alt+Down. Hover the row or tab to its rename button, then press Enter to start editing. Enter saves and Escape cancels. The phone and guided setup follow the same tab order and names. For nested edits, the second panel keeps the list, the third shows the selected page or section, and the fourth edits an item.

### Try a first submission

1. Open **What to have handy → Store page materials** to see what to gather, what comes from the design and which uploads are optional. Choose **Check my accounts**. Apple and Google Play can progress independently. Guides use example screens, captions and existing demo clips. Viewing a guide does not complete a task. Use only fictional data and the sample Apple file and IDs. For a real Google Play invitation, confirm the address and minimum permissions with the Como contact rather than copying the example. Once the accounts, invitations and Cloud/Firebase steps are ready, request an access check and use **Demo: Como confirms access**.
2. Review the listing languages, store text, artwork and support details. On [Store page review](https://galcohen-ctrl.github.io/como-app-builder/?flow=submit&variant=storeReview) use a pencil, then **Cancel** or **Save & return**. Each store has its own screenshots and order. Optional App Store header and search artwork accepts images and video, not GIFs. **Confirm store page** sends nothing. Choose one or more countries for both stores.
3. [Review & send](https://galcohen-ctrl.github.io/como-app-builder/?flow=submit&variant=reviewSend) hands both listings to the Como contact together. Open the receipt or **Back to Builder** to see launch status and edit the app. The submitted summary stays separate.
4. Open **Operations** or [start with the sample CSM review](https://galcohen-ctrl.github.io/como-app-builder/?flow=submit&variant=csm). Choose **Start review**. For a correction, **Mark action needed**, then switch to **Merchant view**. Instructions stay in the private launch email thread. The Merchant opens the store page, saves corrections individually, then selects **Send changes to Como** once. The same request returns to the CSM as **Changes received**.
5. **Approve for preparation → Start build and testing → Mark testing complete**. The CSM coordinates timing and training by email. The team records availability for each store only after checking that Members can download the app. [One store live](https://galcohen-ctrl.github.io/como-app-builder/?flow=submit&variant=oneLive) still shows **Launch in progress** without links in Merchant view.
6. Mark the second store live, then select **Merchant view**. The next visit to the [Full editor](https://galcohen-ctrl.github.io/como-app-builder/?flow=edit) shows the launch celebration once for that launch in this browser. Close it to edit. **Live in both stores** reopens the dates and sample listings without the animation.

The normal route saves progress in this browser. Use **Operations / Merchant view** to switch perspectives on the same request. Direct scenario links start sample data independently of the normal route: [Action needed](https://galcohen-ctrl.github.io/como-app-builder/submit/guided.html?variant=actionNeeded), [saved corrections](https://galcohen-ctrl.github.io/como-app-builder/submit/guided.html?variant=changes), [testing](https://galcohen-ctrl.github.io/como-app-builder/submit/guided.html?variant=testing), [first login after launch](https://galcohen-ctrl.github.io/como-app-builder/submit/guided.html?variant=liveApp). The last link starts a fresh sample launch each time; refreshing the resulting editor does not replay it. There is no scene selector in the Builder.

[All submissions](https://galcohen-ctrl.github.io/como-app-builder/submit/guided.html?variant=csm&view=queue) shows requests saved in this browser, not a shared backend. Search by business, ID or request and open **Files** to download uploaded originals, listing text, generated artwork and screenshot order individually or as a ZIP, including after approval. **Sample files** demonstrates the same downloads without saving a request. For a corrected request, choose **First submission** or **Latest changes**. Built-in screens are recorded as selections, not exported as store-ready screenshots. Roles, logins and availability are simulated; the prototype sends no email and does not build, publish or install an app.

### Earlier checklist and archived requests

The [original checklist](https://galcohen-ctrl.github.io/como-app-builder/submit/index.html) and its [Operations demo](https://galcohen-ctrl.github.io/como-app-builder/submit/index.html?view=ops) remain available for earlier requests and feedback. Their six-step workflow and simulated store controls are separate from the new guided flow. Both can read the same local file archive.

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
- The first-app handoff carries its logo, colours and still app-opening artwork into generated store assets. Guided previews reuse the Builder's Member screens. The earlier checklist uses illustrative pictures.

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
  submit/         guided.html for first submission; index.html for the earlier checklist; shared archive and review tools
comment-relay/    Google Apps Script relay for comments
scripts/          comment download
```

Some internal names are left over from the first experiment: the `src/experiment/` folder and the `bridge-*` ids and classes. They'll be renamed in a later cleanup.

## Working together

- `main` is what the live link shows. Push small changes often, or open a pull request when you want a review first.
- Run `git pull` before you start, so you build on the latest version.
- The use-case links work locally too, for example http://127.0.0.1:5290/?flow=edit and http://127.0.0.1:5290/?flow=submit.
