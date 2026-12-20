# CodeBridge

CodeBridge is a static, responsive Python learning platform built with HTML, CSS, and JavaScript. It includes 50 structured lessons, interactive exercises, quizzes, Firebase Authentication, and Firestore progress tracking.

## Run locally

Use any local static server. For example:

```powershell
python -m http.server 8080
```

Open `http://localhost:8080`. Do not open `file://` pages because browser modules and Firebase imports require HTTP.

## Configure Firebase

1. Create a project at [Firebase Console](https://console.firebase.google.com/).
2. Add a Web app.
3. Copy the Firebase web configuration values into `js/firebase-config.js`.
4. In Authentication, enable **Email/Password**.
5. In Authentication settings, add both `localhost` and the deployed GitHub Pages domain to Authorized domains.
6. Create a Firestore database.
7. Deploy `firestore.rules` in Firebase Console or with the Firebase CLI:

```powershell
firebase deploy --only firestore:rules
```

The values in `firebase-config.js` are public Firebase client configuration, not private credentials. Never put service-account keys or admin credentials in this repository.

## Firebase collections

- `users/{uid}` stores name and email.
- `studentProgress/{uid}` stores completed lessons, quiz scores, current lesson, exercise drafts, course progress, and recent activity.

Firestore rules allow a signed-in student to access only their own documents.

## Email verification and password reset

Account creation sends Firebase's verification email. Password reset sends Firebase's reset email. Sign-in errors and success states are presented on `auth.html`.

## Lesson architecture

`js/lesson-data.js` contains all 50 Python lesson records. `lesson.html` and `js/lesson.js` provide the reusable lesson page, sidebar, previous/next navigation, exercises, quiz, and progress saving.

To add another course:

1. Create a new course data module with the same lesson record shape.
2. Import it in `lesson-catalog.js` and `lesson.js`.
3. Add course links to the navigation and homepage.

The lesson records expose IDs, objectives, exercise instructions, code, and quiz data for future AI tutoring features. The current code does not execute arbitrary student code.

## Deploy to GitHub Pages

The repository includes `.github/workflows/static.yml`. Push to `main` and enable GitHub Pages with **GitHub Actions** as the build source. Configure the Firebase authorized domain for the resulting Pages URL.
