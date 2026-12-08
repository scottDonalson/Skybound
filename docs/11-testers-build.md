# A build for testers

How to turn the game into a file an Android phone can install, without a store. Checked against
Expo's own instructions on 2026-12-07 (docs.expo.dev/build/setup and /build-reference/apk); if a
command here no longer works, those pages are the authority.

Expo's servers do the building. You need a free Expo account and nothing else: no Android Studio,
no Google Play account. The result is a link; anyone you send it to can install the game from it.

## Once only

All of these are typed in a terminal, in the folder `apps/mobile`.

1. **Make an Expo account** at expo.dev if you have not got one.
2. **Sign in:** `npx eas-cli@latest login`. It asks for the account's name and password.
3. **Tie this project to the account:** `npx eas-cli@latest build:configure`. Choose Android when
   asked. It adds a project id to `app.json`; commit that change. `eas.json` is already written
   and it leaves that alone.

## Each time you want a build

1. Have everything committed, and the art packed: `npm run art` (from the top folder).
2. In `apps/mobile`: `npx eas-cli@latest build --platform android --profile preview`
3. The first time, it asks whether to make a keystore (the key that signs the app). Say yes and
   let Expo keep it.
4. Wait. It queues, then builds; a quarter of an hour is ordinary on the free plan. The terminal
   can be closed: `npx eas-cli@latest build:list` shows how it is getting on.
5. It ends with a link to the build's page. That page has an Install button and the address of
   the `.apk` file.

## Getting it onto a phone

Send a tester the link. They open it on their Android phone, download the file and open it.
Android warns that it did not come from the Play Store and asks them to allow installing from
that app (their browser, usually); that is expected. By default anyone with the link can install
the build, so share it only with testers.

A new build is a new link. Installing it over the old one keeps the tester's saved game, as long
as the app's id (`android.package` in `app.json`) has not changed.

## What the profile is

`apps/mobile/eas.json` has two profiles:

- `preview`: `distribution: internal` and `android.buildType: apk`. An `.apk` installs directly.
  This is the one for testers.
- `production`: left empty for now. A store wants an `.aab`, which is what an empty profile makes.

## Before a store, not before testers

- **The app's id** is `com.skybound.game`, from the working title. Once an app is on Google Play
  its id can never change, so settle the name (Ventorum) and change the id before the first store
  upload. Changing it later than that makes a different app, and testers lose their saves.
- **The name shown under the icon** is still "Skybound" (`name` in `app.json`).
- **iPhone** builds need a paid Apple developer account; nothing here covers them.

## The size of the art

The pictures in `apps/mobile/assets/art` are the masters: exact PNGs, about 35 MB. `npm run art`
makes a packed copy of each in `apps/mobile/assets/packed` (WebP for anything with see-through
parts, JPEG for the rooms), about a tenth of the size, and it is the packed copies the game loads
and a build contains. Change a master and run `npm run art` again; never edit a packed file.

## The handbook, as a website

`npm run handbook` writes a small website about the game into `dist/handbook`, from the game's own
data: every building with its picture and numbers, the people, coin, seasons, islands and rules.
Nothing in it is typed by hand, so run it again after the rules or the art change.

It is served from this computer by a Docker container, the same way the other sites here are:

    docker run -d --name ventorum-handbook --restart unless-stopped -p 127.0.0.1:3003:80 `
      -v "C:\Users\ksdon\Desktop\projects\Skybound\dist:/site:ro" `
      -v "C:\Users\ksdon\Desktop\projects\Skybound\tools\handbook\nginx.conf:/etc/nginx/conf.d/default.conf:ro" `
      nginx:alpine

That answers at http://127.0.0.1:3003 on this computer only. It starts again by itself with Docker,
and it serves whatever is in `dist/handbook` at that moment, so rebuilding the handbook updates the
site with nothing else to do. To put it on the internet, give it a hostname in the Cloudflare
tunnel's `config.yml` pointing at `http://127.0.0.1:3003`, as the other sites have.
