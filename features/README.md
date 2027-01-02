# What the app must do

Scenarios in plain Given / When / Then, one file for each part of the app. They were written for the 2.1.0 rewrite and are kept up to date as new parts are built.

- `@1.7.0`: worked in 1.7.0 and must still work, except what the owner left behind (rain, sag, animation, splats).
- `@2.1.0`: new in 2.1.0. `@option-N` is the option of that number on the owner's options page, `../archive/rewrite-2.1.0/review.html`.
- Files with no tag came later (share, about, lessons, layouts, favourites, camera).
- The `# Tests:` line at the top of the older files names the tests of 1.7.0, which are not in this repo. Today's tests are `../tests/test_<part>.js` and `../tests/smoke_<part>.js`.
