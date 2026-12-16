# Four Keeps V48 Ask DM access diagnostics

When the live server rejects the saved access code (401), the character builder now identifies the authentication mismatch, preserves the original question and provides an in-place masked replacement and verification flow. The verification makes a no-token GET request to the same protected Dungeon Master endpoint used by the campaign; it updates the shared Settings state only after successful authentication. The application never exposes the server's configured access code, removes access checks, or persists codes in character drafts.
