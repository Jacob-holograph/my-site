# Danone Foods on AEM Edge Delivery Services

## See the local site

From the repository root in this workspace run the following command, then open [the local homepage](http://127.0.0.1:3000/). Forward port 3000 in your editor if you work over SSH. Stop it with Ctrl+C.

```sh
/opt/alt/python311/bin/python3 migration/preview.py
```

On another machine use Python 3.9 or later. This preview simulates the HTML delivered by AEM. It uses the real repository scripts, local assets and the documents in `migration/content`. No Adobe login is needed for this check. The captured examples are in `.hlx/danone-preview/`.

## How the project fits together

- The code includes a Danone block, interactions, shared styles, local media and page layout files. The root 404.html is served directly. The vendored AEM library is unchanged.
- The 23 pages and two shared documents live separately in authoring. Their HTML source files are under `migration/content`. The local archive `.hlx/danone-content.zip` contains those 25 files. The extra 404 document is only for local preview. The migration directory is excluded from delivery.
- Each page uses one Danone block. Keep the layout row and field keys in the left column intact. Edit the matching text, links and images on the right, including alternative text. Update Title and Description in Metadata. Use nav and footer for shared edits. Some link destinations, breadcrumb labels and the arrangement of components are part of the layout JSON. New layouts require developer work.
- Search uses a snapshot in `assets/danone/search.json`. Refresh this index and the page or product structured data when copy changes. FAQ structured data is generated from displayed panels.
- The public web images are mapped in `migration/media.json`. The 36 downloaded asset originals and raw web capture are in the ignored directories `.hlx/danone-originals` and `.hlx/danone-source`. Keep a private backup before moving workspaces. The raw pages reference production scripts.

## First Adobe preview

1. Have the Adobe site administrator confirm which authoring source is configured for Jacob-holograph/my-site. The public preview currently contains starter content. Use a separate empty staging site for this trial. A code branch can still share existing authored content.
2. Make the code available on a review branch connected to that site. Keep main unchanged until review. Confirm that the branch serves the block, assets and layout JSON.
3. For Adobe Document Authoring, use the [Source API](https://docs.da.live/developers/api/source) helper below with Node 22 or later. Substitute the staging organisation and site. The first command only lists destinations. The second requires an authorised Adobe IMS token in the terminal environment. Keep credentials out of chat, files and Git. For SharePoint, Drive or a different authoring source, use its own import workflow and verify the resulting block rows before bulk import.
4. Preview nav and footer first, then index and the remaining documents in the authoring tool. Check /nav.plain.html and /footer.plain.html for the Danone block. Confirm the homepage at https://BRANCH--SITE--ORG.aem.page/ and compare against the local preview. Test a text edit and an image replacement on staging. Check that the editor preserves nested nutrition tables and root-relative image URLs.
5. Verify all paths, metadata, mobile menus and service integrations before publishing. Publishing content and merging code are separate operations. The helper does neither.

```sh
node migration/upload.mjs ORG/STAGING-SITE
node migration/upload.mjs ORG/STAGING-SITE --write
```

The helper checks all paths before writing and stops on an existing different file or permission failure. Use an empty destination with no concurrent edits. Uploads are sequential and a network failure can leave a partial import. The preflight and multipart requests were tested with simulated responses only.

## Launch review

- This covers the 23 URLs listed in the source sitemap plus the custom error page. Private, unpublished and unlinked pages cannot be verified from that sitemap.
- Ten product variant URLs returned 404 on the source. Their cards retain the source labels and pictures without dead links. Confirm destinations with the product owner, especially the range page's 480g label versus the 450g detail page.
- Four Gotham font references and one original TIFF returned 404. The two Moranga fonts and the web rendition of the TIFF are present. Confirm the missing files and font licensing with the brand team.
- Bazaarvoice identifiers are retained. Reviews, OneTrust and production tracking scripts are not activated. Cookie settings links to the policy until OneTrust is connected. Confirm consent and review configuration before launch.
- The external coupon campaign loads only when clicked. The local test simulates its resize message. Check campaign availability, eligibility, entry tokens and camera requirements with the provider. No live coupon submissions were tested.
- Check outgoing corporate contact links, approved legal text, canonical domain, redirects and search indexing with the site owner. No Adobe import or publication has been performed.

## Developer checks

With the preview running, use Node 22+ and a local Chromium executable. The browser test checks the 23 routes and one missing URL at 390px and 1366px. It checks main copy against the conversion snapshot, image decoding, internal routes, horizontal overflow, navigation, FAQ tabs and accordions, gallery, search, article expansion and the simulated campaign.

```sh
npm ci
npm run lint
npm install --prefix .hlx/tools --ignore-scripts playwright-core@1.37.1 cheerio@1.0.0
NODE_PATH="$PWD/.hlx/tools/node_modules" CHROME="$HOME/.cache/ms-playwright/chromium-1064/chrome-linux/chrome" node migration/check.cjs
```

The conversion script is optional. Running it again replaces generated files including local content, layouts, the search index and 404.html. Back up author edits first. It needs the original private snapshot.

```sh
NODE_PATH="$PWD/.hlx/tools/node_modules" node migration/import.cjs
```
