# day planner

a personal planner for me and my family: Today, Calendar, Plans, Health, Money, Family, Library and Journal. the Today page is the free smartduke Day Planner template, the other seven pages are built in the same look

## where it runs

laptop and iPhone: https://burhanuddink.github.io/day-planner/ on iPhone open it in Safari, tap Share, then Add to Home Screen
Android: the app in the mobile folder, which also reads Health Connect (watch, scale, Hevy workouts)
offline: everything is kept on the device and syncs when it's back online

## live sync

Firebase on the free plan. sign in with the same email and password on every device. each account can only read its own planners (see firestore.rules). the web config in src/components/planner/firebaseConfig.ts is public by design, the rules are what keep the data private

## build

npm install
npm run single                 the one file version, dist/planner.html
PAGES=1 node scripts/single.mjs  the Pages site in _site (the GitHub action builds this on every push to main and puts it on the gh-pages branch, which Pages serves)

android: cd mobile, npm install, npm run apk. it needs the Android SDK and a signing key in mobile/signing/keystore.properties, which is never committed
