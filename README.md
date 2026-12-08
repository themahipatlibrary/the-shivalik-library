# The Shivalik Library

Run `npm start` with Node.js 22 or newer. The server listens on port 3000 by default and supports the `PORT` environment variable.

## Direct Google Forms posting

Applicants submit the seven fields on the library website. The website server validates the fields and posts them over HTTPS to the existing [Google Form](https://forms.gle/R7UrMmd6qhavfJMa8) using its `formResponse` endpoint. Applications are recorded in Google Forms. The website does not save a separate copy.

The entries in `server.mjs` match the public responder page. Keep the Google Form accepting responses without sign-in.

| Website answer | Google Forms entry ID |
| --- | --- |
| Full name | `entry.522060518` |
| Joining date | `entry.1495243921` |
| Phone number | `entry.1690031308` |
| Alternative phone number | `entry.1242770477` |
| Preparing for any exam? | `entry.459777826` |
| Aadhaar number | `entry.1592282286` |
| Address | `entry.881749732` |

The joining date is posted as the date entry's `_year`, `_month` and `_day` components. Google does not document `formResponse` as a public integration API. If you recreate questions, check their entry IDs again. The website shows success only when Google returns a recognized confirmation page. If confirmation is missing, check the form's **Responses** tab before retrying.

## Deploy on Vercel

Use the extracted project folder that contains `vercel.json`. The included configuration builds the static files and deploys two Node.js functions for the home page and the application endpoint.

This direct connection uses the public form endpoint and needs no Apps Script deployment or Vercel environment variables.

### Deploy from the command line

Run these in the extracted project folder with Node.js 22 or newer. The login step opens Vercel's account authorization.

```sh
npx vercel@latest login
npx vercel@latest link
npx vercel@latest deploy --prod
```

In `link`, choose the library's Vercel account or team and create or select its project. If you use the Vercel dashboard with a connected repository, choose the **Other** framework preset and deploy or redeploy. The included `vercel.json` supplies the build and output settings.

Open the deployment URL and submit a sample application with fictional details. The website should show a confirmation. Verify the entry in the Google Form's **Responses** tab.
