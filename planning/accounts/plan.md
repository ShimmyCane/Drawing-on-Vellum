# Plan: public and private projects, with accounts

Written 2026-12-28 from a to-do. **A plan only: nothing here is built, and no database rule has changed.**

## Today
One account, the owner's. Every `vl2_` table and the file bucket are owner only. Others can see a project only through a share link, which shows a copy and needs no account.

## What it would give
- **Private** (the default): only the owner.
- **Public:** anyone with the address can look. No account.
- **Members:** a named person with an account is a **viewer** or an **editor** of one project. Only the owner invites, removes, shares, deletes or archives.

## Stages, each usable alone

**0. Before a second account exists**
- Turn off open sign-up. Accounts are made by the owner only.
- Check every rule and function in the database project that a signed-in user can reach, not only `vl2_`: other apps live there. Close what is not meant for guests.
- A test that signs in as a stranger and tries every table, function and bucket. It must get nothing.

**1. Public projects, view only (no accounts)**
- A "Public" switch under Share project: one lasting address, whose copy the owner can update.
- Built on share links, so no table rule changes for visitors.

**2. Members**
- Table `vl2_members (project_id, user_id, role, added_at, revoked_at)`, owner writes, nobody deletes.
- One function, `vl2_role(project_id)`, that every rule asks. The owner keeps full access as now.
- Rules: members read their project's rows; editors also write them; a row cannot be moved to another project.
- Files: rules on the folder `2/<project id>/`. Share copies stay owner only. Pictures still at 1.7.0's old paths are copied into the project's folder first.
- Usage, shortcuts and notes without a project belong to the person who made them (a `user_id` column).
- "Last edited" addresses are read by the owner only.

**3. The app**
- Sign in by an emailed link for members.
- A viewer's project looks like a shared copy: nothing is saved.
- When someone is added to a project, their device fetches all of it (today it only asks for what changed since it last looked).
- When someone is removed, nothing more reaches them. What their device already has cannot be taken back, and the screen says so before inviting.
- `js/data/data.js` is near its line limit and is split first.

**4. Later, if wanted:** comments for viewers, inviting from inside the app, who changed what.

## Tests that must pass before it goes live
For each of owner, editor, viewer, removed member, stranger and visitor: read, write, move a row between projects, overwrite another project's row by its id, read and write files, make and revoke a share link.

## For the owner to decide
1. Do other people need to **edit**, or only **look**? Only look: stage 1 is enough.
2. Guests in the same database project (less work, needs stage 0 done with care), or a new one just for Drawing on Vellum (fully apart, but the data and files move)?
3. Can an editor add and delete sheets, or only draw?
4. Who are the first people: one or two, or many?
