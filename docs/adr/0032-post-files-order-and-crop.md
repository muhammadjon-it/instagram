# ADR-0032 — A post file belongs to one post; order and crop are fixed at publication

Status: proposed

## Decision

`Media` gets `postId`, `position` and the crop (`cropX`, `cropY`, `cropZoom`). `Post` gets `aspect` and `publishedAt`. The many-to-many table `_MediaToPost` is removed. `POST /api/posts` stores the order and the crop and puts the files into the processing queue in one transaction. FFmpeg cuts the picture or video on the server, and only the cut copy is ever served.

## Why

- The old link table has no order, so a carousel was sorted by upload time. Parallel uploads would mix the slides.
- Cropping with CSS only would hide the rest of the picture on the screen, but anyone could download the whole file. People often crop out something private.
- If a file could belong to two posts, deleting one post would break the other, and a second post could change the crop of a published one.
- A slow video is published later than it was created. The feed needs the moment of publication, otherwise a late post lands below the reader and is missed.

## Alternatives

- A `PostMedia` table with order and crop: needed only if one file is used in many posts. Reposts (006) will point to the post, not to its files.
- Cropping in the browser with canvas: impossible for video, and photos would lose quality twice.

## Consequences

- For a cropped file the copy is served even when it is larger than the original. The rule "serve the original if the copy is larger" (R-018) stays for files that were not cropped.
- The migration stops with a clear message if one file is linked to several posts. The interface never allowed this; the local database has no posts.
- `POST /api/posts` takes `media` instead of `mediaIds`, and post files no longer need `/complete`. Stories and Reels keep the old way.
