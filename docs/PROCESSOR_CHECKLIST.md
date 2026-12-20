# Processor Checklist

Version: 0.1
Status: Draft. Closes PRIVACY_REVIEW section 8 item 9 once the product
owner has done each check and recorded the result. Not legal advice.
Date: 2026-12-20

Each processor handles personal data for Year 8 Learning Adventure
(PRIVACY_REVIEW section 6). UK GDPR Article 28 requires a contract with
each one, and a transfer outside the UK needs a safeguard such as the UK
International Data Transfer Addendum or the UK Extension to the EU–US
Data Privacy Framework. Only the account owner can accept terms or read
the terms that apply to their account, so these checks are for the
product owner. Record the date and the result in the last column, and
keep a PDF or a screenshot of each accepted term outside the repository.

Terms change. Check the current versions on the providers' own sites;
the names below are what to look for, not quotes.

| #   | Processor                        | Check                                                                                                                                                                                                                | Where                                                                                                    | Result                          |
| --- | -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------- |
| 1   | Google Firebase (Firestore)      | The Firebase Data Processing and Security Terms are accepted for the production project                                                                                                                              | Firebase console → Project settings → Privacy (or the Google Cloud console's data processing terms page) |                                 |
| 2   | Google Firebase (Firestore)      | The database location is `europe-west2` in the production project, as in the test project                                                                                                                            | Firebase console → Firestore → the database's location                                                   |                                 |
| 3   | Google Firebase (Authentication) | Where Authentication stores parent emails and password hashes, and which transfer safeguard the terms give (Firebase Authentication has no region setting on the free plan)                                          | The Firebase privacy and security page; the terms in check 1                                             |                                 |
| 4   | Vercel                           | Vercel's Data Processing Addendum covers the account (on the Hobby plan, check that it applies at all; it may need a paid plan, which needs approval under CLAUDE.md section 15)                                     | vercel.com legal pages; account settings                                                                 |                                 |
| 5   | Vercel                           | How long request logs are kept, and that they hold only request metadata (path, status, time), not bodies                                                                                                            | Vercel dashboard → the project → Logs; Vercel's documentation                                            |                                 |
| 6   | Vercel                           | Functions run in `lhr1` (London), as `vercel.json` sets, in the production project                                                                                                                                   | Vercel dashboard → the project → Settings → Functions                                                    |                                 |
| 7   | Groq (AI tutor, ADR-019)         | The API terms: whether inputs are kept, for how long, whether they are used for training, and the data processing terms                                                                                              | Groq's terms and privacy pages; the Groq console                                                         |                                 |
| 8   | Cloudflare Workers AI (ADR-019)  | Cloudflare's data processing addendum, and its statement on Workers AI inputs (kept, logged, used for training)                                                                                                      | Cloudflare's legal pages; the dashboard                                                                  |                                 |
| 9   | Google Gemini, free tier         | Already accepted on 2026-12-14 that unpaid-service inputs may be used to improve Google's products. Confirm the current terms still say what was accepted, and that the privacy notice says so (it does: `/privacy`) | Google AI Studio terms                                                                                   |                                 |
| 10  | GitHub                           | Holds code and test fixtures only, never real student data. The retention workflow's logs show counts only. No check needed beyond keeping it so                                                                     | Not applicable                                                                                           | Not a processor of student data |

## When every row has a result

1. Update PRIVACY_REVIEW section 6 with what each check found, and
   strike out section 8 item 9.
2. Update the DPIA (`docs/DPIA.md`) risk 10 with the residual risk.
3. If any check fails (for example, Vercel's addendum needs a paid
   plan), record the options and ask the product owner to decide;
   nothing billable is enabled without approval.
