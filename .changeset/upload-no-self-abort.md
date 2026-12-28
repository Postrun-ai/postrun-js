---
'@postrun/js': patch
'@postrun/react': patch
---

`uploadFile` no longer aborts the upload on the server. Before, a failed part, a failed `complete` or an aborted `signal` sent `POST /v1/media/{id}/multipart/abort`, which made the media asset `failed`, and a refused abort escaped as an unhandled rejection. Now `signal` only stops sending bytes, a failure only rejects the returned promise, and the media asset keeps its upload until you call `mediaAbort` or the upload expires.

`useMediaUpload` keeps its behaviour for `remove` and `reset`: an item still sending bytes is aborted on the server, through `mediaAbort`. An item whose bytes fail to send is no longer aborted on the server; its media asset stays `uploading` until the upload expires.
