---
bump: patch
type: fix
---

Send check-ins and diagnose reports in full when they contain non-ASCII characters, such as an accented check-in identifier or app name. The `Content-Length` header counted characters instead of bytes, so the request body arrived cut off.
