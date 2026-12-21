---
'@directus/app': patch
---

Fixed the permissions filter crashing when an `_in` / `_nin` rule uses a dynamic variable such as `$CURRENT_USER.<field>`
