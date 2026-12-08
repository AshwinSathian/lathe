# Remove the location from a video before you share it

Phones save where a video was recorded, often to within a few metres, along with the phone model and the time. Action cameras and drones go further and record a track of GPS readings beside the picture. [Remove video metadata](https://lathe.ashwinsathian.com/remove-video-metadata) finds these and makes a copy without them. It runs on your device, so the video is not uploaded to clean it.

## Steps

1. Open [Remove video metadata](https://lathe.ashwinsathian.com/remove-video-metadata) and add one or more videos.
2. Select **Remove video metadata**.
3. Read what was found, then download the copy.

## What it removes

| Found | Where it comes from |
|---|---|
| Where it was recorded | iPhones store it as a QuickTime key, Android phones as an MP4 location box. Both are read and named |
| Phone or camera | Make, model and serial details |
| When it was recorded | The recording date and time |
| Software | The phone's software version or the editing app |
| Names | Author and artist fields |
| Sensor data tracks | GoPro GPS telemetry, Apple timed metadata, camera motion data, and the text tracks drones use for position and height |

The copy keeps only picture and sound. They are copied as they are, not re-encoded, so quality and file size stay the same and a long video takes a second or two.

## The other video tools

- [Trim video](https://lathe.ashwinsathian.com/trim-video) cuts a clip without re-encoding. Play to a moment and choose **Start here** or **End here**. The frames back to the previous keyframe are kept but marked to be skipped, so the clip plays from exactly where you chose.
- [Extract audio](https://lathe.ashwinsathian.com/extract-audio) saves the sound as it was recorded: AAC as M4A, Opus as Ogg, MP3 as MP3.
- [Change video format](https://lathe.ashwinsathian.com/convert-video) moves a video between MP4, MOV, MKV and WebM. A container that cannot hold a stream, such as WebM with H.264 video, is named rather than converted.

None of them carry metadata over to the new file.

## What it does not check

It does not look at what the video shows or says: faces, number plates, screens, street signs or voices can give away as much as a location tag. Lathe does not re-encode video, so it cannot blur anything in the picture.

## Related

- [Remove photo metadata](remove-photo-metadata.md)
- [Check before sharing](check-before-sharing.md)
