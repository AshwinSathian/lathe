# Manual device checklist

Automated tests ran in Chromium and WebKit mobile emulation. None of the items below have been run on a physical device. Tick them on a real iPhone (Safari) and a real Android phone (Chrome), then update [browser support](browser-support.md).

Use test documents only.

## Application window (1.3)

- [ ] Installed on a Chromium desktop: the toolbar is the title bar, its empty parts drag the window and its buttons still click. No search text or footer, and the window never scrolls.
- [ ] macOS Safari, Add to Dock: a plain window with the toolbar under the system title bar.
- [ ] iPhone Home Screen app and Android installed app: the toolbar clears the status bar, the action button clears the home indicator, and there is no rubber-band on the window.
- [ ] iPhone Safari tab: the toolbar tint matches the page; a swipe back lands on a painted page.
- [ ] Load a photo in Photo editor, open Crop image from the switcher: the photo is there.
- [ ] Share a result from a phone to Files or Photos.
- [ ] The info button on a tool opens the tool's notes, and **Done** closes them.

## Both phones

- [ ] Open the home page. It scrolls smoothly and the animation does not stutter.
- [ ] Choose a photo from the camera roll in [Compress image](https://lathe.ashwinsathian.com/compress-image), run it and download the result.
- [ ] [Redact PDF](https://lathe.ashwinsathian.com/redact-pdf): a swipe scrolls and draws nothing. **Add box** adds a box. Drag it, resize it from its corner and delete it.
- [ ] Run the redaction, tap **Check the result** and confirm the area is black.
- [ ] [Sign PDF](https://lathe.ashwinsathian.com/sign-pdf): draw with a finger, tap the page, drag the signature and save.
- [ ] [Crop image](https://lathe.ashwinsathian.com/crop-image): drag each corner.
- [ ] [Organise PDF](https://lathe.ashwinsathian.com/organize-pdf): move a page, delete it and undo.
- [ ] [Photo editor](https://lathe.ashwinsathian.com/adjust-image): the photo stays visible while you move a slider.
- [ ] [Scan to PDF](https://lathe.ashwinsathian.com/scan-to-pdf): **Scan with camera** opens the back camera. Hold it over a page on a table: the outline turns green and a photo is taken without tapping. Turn the page and a second one is taken. **Light** switches the torch on and off where the phone has one. **Done** adds both photos, and the corners can be dragged with the loupe visible beside the finger.
- [ ] Scan to PDF: refuse camera permission. Lathe says so and opens the phone's own camera.
- [ ] Run a tool, turn on airplane mode, reload and run it again.
- [ ] Open a 100-page PDF and a 12 MP photo. Note if the tab reloads.

## iPhone

- [ ] [HEIC to JPG](https://lathe.ashwinsathian.com/heic-to-jpg) on a real photo, a Live Photo and a burst. Colours match the Photos app.
- [ ] [JPG to HEIC](https://lathe.ashwinsathian.com/jpg-to-heic) produces a file that opens in Photos.
- [ ] Add to Home Screen and open it offline.
- [ ] VoiceOver: add a redaction box and move it. Each control is announced.

## Android

- [ ] Install the app from Chrome's menu and open it offline.
- [ ] TalkBack: add a redaction box and move it. Each control is announced.
