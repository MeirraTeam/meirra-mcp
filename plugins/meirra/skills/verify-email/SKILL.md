---
name: verify-email
description: Check whether email addresses can receive mail before sending to them, with the Meirra connector. Use when the user wants to verify, validate or clean one email address or a short list, or asks if an address is real, risky or disposable.
license: MIT
---

# Verify email addresses

Use `verify_email` to check one address at a time. Each address is one paid call.

## Steps

1. Take the addresses the user gave. Remove exact duplicates and anything that is plainly not an address, and say what you removed.
2. For more than ten addresses, say how many paid calls that is and confirm before you start. Call `get_account` (free) to check the balance covers them.
3. Call `verify_email` once per address, with `email` and its own `idempotency_key`.

## How to report the result

- Sort the addresses into three groups: safe to send, risky, and do not send.
- Explain the flags in plain words: a role address (such as info@) reaches a team, not a person; a free-provider address is a personal mailbox; a disposable address is temporary.
- Never guess at a status the result does not give.
- Treat the addresses as the user's private data: use them only for this check and do not repeat the full list back unless asked.
