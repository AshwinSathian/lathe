# What a file gives away, and how to check before you share it

A PDF, Word document, photo or video often carries more than it shows. [Check before sharing](https://lathe.ashwinsathian.com/share-check) finds what travels with a file, makes a copy without it, and says what it could not remove. It runs on your device, so the file you are worried about is not uploaded to check it.

## Steps

1. Open [Check before sharing](https://lathe.ashwinsathian.com/share-check) and add one or more PDFs, Word files, photos or videos.
2. Select **Check before sharing**.
3. Read the findings. **Removed** means the copy no longer holds it. **Needs you** means Lathe could not remove it safely, and links to the tool that can. **Kept** means it was left on purpose, such as filled-in form values you can see.
4. Download the cleaned copy. The findings stay on screen and are not saved with it, because they quote what was removed.

## What it looks for

| In | Lathe looks for |
|---|---|
| PDF | Text that is in the file but not visible: under a black box, coloured like the page, outside the page or too small to see. Earlier versions saved inside the file by later edits. Document properties and XMP, including edit history. Comments, highlights and their authors. Attached files. Scripts. Hidden layers. Cropped-off areas. Form fields that hold values but are hidden. Location and camera data in embedded photos |
| Word | Tracked changes and who made them. Comments and their authors. Text formatted as hidden. Author, last editor, company, editing time and revision count. The path of the template it was made from, which often names a computer account. Editing session IDs that link documents edited together. Embedded spreadsheets and documents. Location data in pictures |
| Video | Where it was recorded, in the forms iPhones and Android phones use. Phone model, recording date, software and names. Tracks of GPS and sensor readings from action cameras and drones |
| Photo | GPS location and place names. Camera model and serial numbers. Owner, artist and copyright names. When it was taken. Editing software. A hidden thumbnail, which can show the photo before it was cropped. Optionally, faces and readable text, such as an email address on a screen |

## How the cleaned copy is made

- **PDF:** written as a new file holding only the current version. Pages with hidden text or cropped-off areas, and every page of a file with hidden layers, are rebuilt as images, so that text is gone. Text on other pages stays selectable. Turn off **Rebuild PDF pages that hide content as images** to keep every page as text, and the finding becomes **Needs you** with a link to Redact PDF.
- **Word:** tracked changes are accepted, so deleted text is removed and inserted text stays. Comments, hidden text, properties, the saved preview picture, the template path and session IDs are removed. JPEG and PNG pictures always lose their metadata, without being re-encoded. Metadata in other picture formats is reported as **Needs you**.
- **Video:** picture and sound are copied into a new file without re-encoding, and nothing else comes with them. See [removing the location from a video](remove-video-location.md).
- **Photo:** metadata is removed. JPEG and PNG keep their compressed pixels, and other formats are saved again.

## What it does not check

It never calls a file safe. It does not read what the pages say, so it cannot tell you a sentence is confidential. It does not see text hidden under a picture, fonts or images that reveal how the file was made, or what is inside an embedded spreadsheet. For photos, it does not judge what the picture shows unless you turn on looking for faces and text, which downloads about 20 MB of models from this site once, and a detector can miss things.

## Related

- [Redact a PDF](redact-a-pdf.md)
- [Remove photo metadata](remove-photo-metadata.md)
- [Threat model](../threat-model.md)
