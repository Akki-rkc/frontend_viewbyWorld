# Browser smoke scripts

The browser scripts no longer depend on bundled demo accounts or photographs. Run them only against a disposable local database that you populated for testing. They exercise real account and commerce flows and may create records.

Provide the test environment through these variables before running a script:

- `VBW_TEST_PASSWORD`
- `VBW_TEST_BUYER_EMAIL`, `VBW_TEST_CREATOR_EMAIL`, `VBW_TEST_CREATOR2_EMAIL`, and `VBW_TEST_ADMIN_EMAIL` as needed by the selected script
- `VBW_TEST_IMAGE` with a local JPEG, PNG, or WebP path
- `VBW_TEST_PHOTO_TITLE`, `VBW_TEST_PHOTO_ID`, and `VBW_TEST_CREATOR_ID` for catalog-dependent flows

The unit tests under `backend/market` create synthetic image inputs in memory and do not need these browser fixtures.
