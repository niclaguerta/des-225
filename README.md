# Match the Silhouette

Website for a playful DES 225 installation: visitors are encouraged to match the silhouettes on the wall.

The page cycles through silhouette scenes for people to match.

## Controls

The page opens on a title page ("ACT YOUR AGE!") with a one-line how-to. Click **Start**, or press Enter or Space, to begin the first scene; the camera turns on then. After an auto-update reload the title page is skipped, so the installation carries on where it was. To show the title page again, reload the page.

| Key | Action |
| --- | --- |
| → / ← | Next / previous scene (swipe on touch screens) |
| Space, or the ⏸ button (top right) | Pause / resume the timer and turn the camera off / on (pose sounds keep playing) |
| F | Fullscreen (Esc to exit) |
| M, or the 🔈 button (top right) | Mute / unmute all the sounds |

Each scene lasts 15 seconds. Change `SCENE_SECONDS` at the top of `script.js` to adjust.

## Sounds

Each scene plays a short sound once when it starts (the `sound` in `scenes.js`, a file in `assets/sounds/`). A camera shutter sound plays with the flash when the photo is taken (`SHUTTER_BOOST` turns it up, since the recording is quiet). A soft blip marks each of the last 5 seconds before the photo (`TICK_VOLUME` sets how loud, `TICK_LENGTH` how long). Press **M** or the speaker button to mute or unmute. To make one sound quieter, add `volume` to its scene (for example `volume: 0.5`). To make a quiet recording louder than full volume, add `boost` instead (for example `boost: 3`, used for the paint strokes); `SOUND_VOLUME` at the top of the sound section in `script.js` sets the overall level.

Browsers don't play sound until someone has clicked or pressed a key on the page. At the exhibit, click anywhere or press a key once after opening the installation (and again after an auto-update reload if the sound doesn't come back). To skip this entirely, start Chrome with the `--autoplay-policy=no-user-gesture-required` option.

## Webcam photo

The last 5 seconds of each scene count down on screen with a camera badge and a "say cheese!" label, and a live, mirrored camera preview appears in the top-right corner so people can line up. Then the timer (with "until the next pose" curved under it), countdown, preview and buttons disappear, and a moment later (`SNAP_DELAY`) the webcam takes the photo, so none of them are on the wall in it. The photo is saved as the camera sees it, not mirrored. The photo shows for 6 seconds, then the next scene starts. Change `COUNTDOWN` and `PHOTO_SECONDS` at the top of `script.js` to adjust.

It uses the browser's built-in camera API, so no extra library is needed. It picks a plugged-in USB webcam first, then the laptop's own camera, and skips an iPhone (Continuity Camera) or virtual cameras unless nothing else is connected. To use the laptop camera instead, unplug the webcam and reload. The browser asks for camera permission the first time; click Allow. The camera only works on `https://` pages or `localhost`, which includes the GitHub Pages site. If permission is refused or there is no camera, scenes advance without photos. While paused, the timer stops, no photos are taken, and the camera is fully turned off (the Mac's green camera light goes out). Resuming turns it back on.

## Photo gallery

Every photo is saved in the browser on the laptop running the installation. To see them, open `gallery.html` (https://niclaguerta.github.io/des-225/gallery.html) **on the same laptop, in the same browser**. Click a photo to see it larger (← → step through, Esc or a click outside closes). From there you can download one photo or all of them as a .zip, or delete them.

**Share** opens the photo large with a box where a visitor types their email; **Send** emails them the photo from your UC Davis address, with your name as the sender (see Email a photo). Below the box, **Or share another way** opens the Mac's share menu for AirDrop, Messages or Mail instead.

- Photos never leave the laptop; nothing is uploaded.
- They stay until you delete them or clear the browser's site data, so download a .zip after the exhibition.
- Use Chrome for the installation. Safari can clear a site's saved data after a week of not visiting it.
- The gallery updates by itself if it's open in another tab while the installation runs.

## Editing scenes

Scenes live in `scenes.js` and the figure shapes in `icons.js`. A scene is a name (shown as the title at the top of the screen) plus a list of figures:

```js
{ name: "Goal-Oriented Performance", asDrawn: true, figures: [{ icon: "barbellLift" }, { icon: "sideLunge" }, /* … */] }
```

`asDrawn: true` shows the figures exactly as they're arranged in the artwork. Without it, figures are packed side by side as close as they fit (change `GAP` in `script.js` to space them out). Every scene stands on the bottom edge of the screen, so set the screen so its bottom edge meets the floor.

For a wide `asDrawn` group that can't get bigger without running off the sides, `stretch` makes the figures taller without making them wider (the 8 designers use `stretch: 1.12`, 12% taller).

To add new artwork, each figure becomes an entry in `icons.js` holding its SVG path data (circles, ellipses and polygons need converting to paths first). After any change, bump the `?v=` number in `index.html` so browsers load the new files.

## Credits

Silhouettes from the "very serious designers", "very serious athletes", "very yeehaw", "very responsible adults", "very outdoorsy", "very sporty", "very productive", "very spooky", "very chivalrous", "very creative", "very nurturing" and "very busy" artworks.

Sound effects by Dragon Studio (keyboard typing, wolf howl, sword slice, dubstep), flutie8211 (vacuum), freesound_community (paint strokes, yay, referee whistle), lazychillzone (yeehaw), loswin23 (bird chirp), phatphrogstudio (attack grunt), Universfield (exertion grunts, pouring water, water splash), geriart (camera shutter) and freesound_community (countdown beep).

## Run locally

Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8000
```

## Email a photo

In the gallery, **Share** lets a visitor type their address and get the photo emailed to them. Friends in the same photo can add their addresses too, separated by commas (up to 5, set by `MAX_RECIPIENTS` in both `email/Code.gs` and `gallery.html`); each person gets their own copy, so nobody sees the others' addresses. The email is sent by a small free Google Apps Script ("DES 225 photo email") running on the UC Davis Google account, so photos arrive from that address with "Nicole Laguerta" as the sender. Addresses aren't saved anywhere, and the box is cleared after each send so the next visitor can't see it. The account can send 1,500 of these emails a day.

It's set up and live. To set it up again on another account (the Email button stays hidden while `EMAIL_URL` is empty):

1. Make a new Gmail account just for the exhibit (visitors will see it as the sender).
2. Signed in as that account, go to [script.google.com](https://script.google.com) and click **New project**.
3. Delete the starter code, paste in everything from `email/Code.gs`, give the project a name, and click Save.
4. Click **Deploy → New deployment**. Click the gear next to "Select type" and choose **Web app**. Set **Execute as: Me** and **Who has access: Anyone**, then click **Deploy**.
5. Click **Authorize access** and pick the exhibit account. Google will say it "hasn't verified this app" because it's your own new script: click **Advanced → Go to (your project name) (unsafe) → Allow**.
6. Copy the **Web app URL** (it ends in `/exec`). Opening it in a browser should show `"ready":true`.
7. Paste that URL between the quotes of `EMAIL_URL` in `gallery.html`, then commit and push.

To change the email's wording, edit `SENDER_NAME`, `SUBJECT` and `MESSAGE` at the top of the script. After any change to the script, click **Deploy → Manage deployments → ✏️ → Version: New version → Deploy**; the URL stays the same.

`EMAIL_KEY` must be the same in `email/Code.gs` and `gallery.html`. It keeps casual visitors to the script's address from sending through it, but anyone who reads the site's code can find it, so the daily Gmail limit is the real cap.

## Auto-update

Once a minute, the installation checks whether a newer version is live (a higher `?v=` number in `index.html`). If there is one, it reloads itself at the next scene change and carries on from there, so a laptop left running always ends up on the latest version. This is why it matters to bump `?v=` with every change.

A reload exits fullscreen started with the button or **F**, so in that mode the update waits until you leave fullscreen. To get updates even while full screen, use Chrome's own full screen instead: **View → Enter Full Screen** (Cmd+Ctrl+F), which stays on through reloads.

## Fullscreen

Click the button in the top-right corner or press **F**. While fullscreen, the button and cursor hide after a few seconds of no movement.

## Files

- `index.html` — page markup
- `style.css` — styles
- `icons.js` — silhouette shapes
- `scenes.js` — scenes
- `script.js` — draws and packs silhouettes, scene switching, timer, webcam photo, fullscreen
- `photos-db.js` — saves photos in the browser (shared with the gallery)
- `gallery.html` — view, share, email, download and delete saved photos
- `email/Code.gs` — Google Apps Script that sends photo emails (see Email a photo)
- `assets/background.webp` — background artwork
- `assets/sounds/` — scene sounds
