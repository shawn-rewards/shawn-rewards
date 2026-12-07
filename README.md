# Shawn Rewards

Shawn Rewards is a static referral directory for GitHub Pages. Visitors can search offers, filter by category, and switch between light and dark mode. The site starts in dark mode and saves the visitor’s choice in the browser.

## Preview locally

From the project directory, run:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [http://127.0.0.1:8000/](http://127.0.0.1:8000/). Serve the files over HTTP so the browser can fetch `referrals.json`. Python is used only for this optional preview.

## Publish on GitHub Pages

1. Place all project files, including the empty `.nojekyll` file, at the root of the GitHub repository on its publishing branch, for example `main`.
2. In the repository, open **Settings → Pages**. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
3. Select the publishing branch and **/(root)**, then click **Save**.
4. Once the deployment finishes, open the URL shown in **Settings → Pages**. A project named `shawn-rewards` typically uses `https://OWNER.github.io/shawn-rewards/`. A repository named `OWNER.github.io` uses `https://OWNER.github.io/`.

GitHub Pages serves the files directly. The site uses no backend, database, or build dependencies. [GitHub Pages publishing documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## Add or update offers

Edit only [`referrals.json`](referrals.json). It contains a JSON array with one object per offer. Duplicate an offer to get started, then replace its values with verified terms.

| Field | Value |
| --- | --- |
| `name` | Public bank, issuer, brokerage, product, or provider name |
| `category` | `Bank Accounts`, `Credit Cards`, `Brokerage Accounts`, or `Other Rewards` |
| `bonus` | Public description of the referral bonus, or `null` while pending |
| `eligibility` | Public requirements and qualifying deadlines, or `null` while pending |
| `expiresOn` | Expiration as `YYYY-MM-DD`, or `null` if the expiration date is unavailable |
| `lastVerified` | Date you checked the terms as `YYYY-MM-DD`, or `null` while pending |
| `referralUrl` | Public HTTPS referral link, or `null` |
| `referralEmail` | Public referral-request inbox, or `null` |
| `referralCode` | Public referral code, or `null` if unavailable |
| `sample` | `true` to label the offer as a sample and disable its actions. Set to `false` or omit it for live offers. |

Set at least one of `referralUrl`, `referralEmail`, or `referralCode`. The site displays each supplied referral method. Email requests open a prefilled draft in the visitor’s configured mail app. The visitor chooses whether to send it.

An offer remains visible through its expiration date in the visitor’s local time and drops off at the next local midnight. Remove expired or withdrawn offers from the JSON when cleaning up. Use `[]` when there are no offers to list.

Preview your changes, check both the terms and the destination for each live offer, and commit the JSON change to the publishing branch. Everything in the JSON is publicly downloadable, including expired offers still in the file. Use a dedicated public inbox for email referrals and keep account numbers, banking details, and other private information out of the repository.
