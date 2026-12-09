# Offline test strategy

**Status:** Initial proposal

For each core local workflow: disable network access, install or cold-start with network unavailable, create/read/update the data in scope, force-stop/relaunch, and verify persisted content and clear status. Test loss of connectivity during optional map loading/export separately. Confirm no core workflow blocks on network timeout. For tracking, additionally test permission loss, app process death, device restart where supported, and platform background restrictions. Run applicable cases on Android and iOS.
