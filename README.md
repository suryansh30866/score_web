# Robo Arena scoreboard

A responsive public scoreboard and phone-friendly admin page for Robowars and Robosoccer. The public page is `index.html`; the admin page is `admin91939.html`.

## Preview

Open `index.html` in a browser. Until the Firebase user and database rules are set up, the site shows a setup status and score changes cannot sync between devices. Local preview state is saved in that browser only.

## Enable phone-to-scoreboard live sync

1. The Firebase web app settings from the project are already in `firebase-config.js`.
2. In Firebase Authentication, enable **Email/Password** and add a user with the email `batman@score-d1994.firebaseapp.com`. Set the password privately in Firebase Console; the website does not store it.
3. The site shows `batman` as the admin ID and maps it to that Firebase Authentication user.
4. Publish the included `database.rules.json` rules in Realtime Database > Rules. They allow public scoreboard reads and allow only this authenticated account to write match data.
5. Host this folder on Firebase Hosting. Open the hosted `index.html` on the projector and `admin91939.html` on the scorekeeper's phone. Both devices need internet access.

The password is managed by Firebase Authentication and is never stored in the website files or Realtime Database. The Firebase web config is public project identification data; database rules authorize score writes.

## Files

- `index.html` — public live scoreboard
- `admin91939.html` — scorekeeper sign-in and match controls
- `firebase-config.js` — Firebase project settings and allowed admin ID
- `database.rules.json` — public read, scorekeeper-only write rule template

The default event name, team names, and clock length are placeholders and can be changed from the admin page after Firebase is connected.
