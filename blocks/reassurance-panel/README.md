# Reassurance Panel

A content-only block with three authored items, each containing an image,
a short heading, and a line of text. Items form a three-column row from
900px and stack below that breakpoint. Images and their wrappers reserve
64 × 64 pixels before loading. The decorator does not fetch content or
replace images, links, or field elements.

## Document authoring

In Experience Workspace / da.live, insert a table with a merged first row
named **Reassurance Panel**, followed by three data rows and three columns:

| Reassurance Panel | | |
| --- | --- | --- |
| Returns image | Returns | Demo only: review the merchant's returns policy. |
| Warranty image | Warranty | Demo only: check the product's warranty terms. |
| Support image | Support | Demo only: contact the merchant for assistance. |

The first row is the block-name header, not a separate column-label row.
Use decorative images with empty alternative text when the heading already
conveys their meaning. Author a real heading in column two when possible;
plain text receives a level-three ARIA heading during decoration.
All rows are retained, including incomplete rows while an author is editing.
Three items are the lab's content convention, not a truncation limit.

These examples do **not** promise a return period, warranty, or support SLA.
Replace demo copy only with merchant-approved policy text.

## Universal Editor

The source is [_reassurance-panel.json](./_reassurance-panel.json). Its parent
definition creates three rows and permits repeatable reassurance items.
Each item model exposes **Image**, **Heading**, and **Text**. The DA plugin's
selectors target the original, undecorated cells.

Run `npm run build:json` after changing a fragment. This dependency-free
build discovers per-block fragments and base fragments in `models/`, validates
their arrays and unique IDs, and generates the three root component JSON files.
Do not edit those outputs by hand. The base section filter intentionally
exposes only this lab block; this is not a complete model catalogue for the site.

`moveInstrumentation()` transfers `data-aue-*` and `data-richtext-*` attributes
from each replaced row to its list item. Original field nodes and images are
moved intact, so their own anchors survive without copying or re-instrumentation.
The block's original container is retained.

For a branch-only editor check, use **Open in UE** from the dedicated
`/lab7-reassurance` document and select the content URL
`https://agent-lab7--accs-commerce-practice-storefront--gpal-adobe.ue.da.live/lab7-reassurance`.
Do not switch the site's default editor or publish the demo to live merely
to test this branch. Compiled models and preserved anchors alone do not prove
that an authenticated editor can edit and save; record that check separately.

### Lab verification status

The branch preview renders three items at mobile and desktop widths. The
deployed JavaScript, CSS, and three model outputs match the local files exactly.
An authenticated request to the UE content URL returns HTTP 200, the
`reassurance-panel` component, and Image/Heading/Text instrumentation for all
three items. The UE service also injects its editor scripts automatically.

The signed-in Universal Editor UI currently reports **Couldn't connect to
the page**. Interactive field editing and saving remain unverified; this is
not a passing Step 9 editor check. An unauthenticated HTTP 401 is expected
for that content endpoint and does not establish missing permissions.
No site editor flags, permissions, or mesh CORS settings were changed.

## Validation

```sh
npm run build:json
TZ=America/New_York node --test --experimental-test-coverage \
  test/blocks/commerce-cart/delivery-estimate.test.js \
  test/blocks/reassurance-panel/reassurance-panel.test.js \
  test/build-models.test.js
npm run lint
```

Also check real DOM rendering at mobile and desktop widths, keyboard access
to any authored links, and unchanged geometry while image requests are held
and then released. Preview the dedicated lab document only; main is unchanged.
