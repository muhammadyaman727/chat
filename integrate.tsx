### Integrate Firebase Google Authentication into My Existing Next.js Chatbot

I am using an existing Next.js AI chatbot project. Integrate a complete, fully functional Google Authentication system using Firebase Authentication.

**Important:** Do not rebuild my application or change its existing UI, design, layout, chatbot functionality, or components unnecessarily.

**Requirements:**

1. Firebase Configuration
   - Install and configure the Firebase SDK.
   - Create a centralized Firebase configuration file.
   - Use environment variables for Firebase configuration.
   - Initialize Firebase only once.

2. Google Authentication
   - Implement Google Sign-In using Firebase Authentication.
   - Use GoogleAuthProvider and signInWithPopup.
   - Support successful login and logout.
   - Handle authentication errors properly.

3. User Profile
   - Display the authenticated user's Google profile picture.
   - Display their Google name and email.
   - Add a user profile dropdown with account options.
   - Update the UI immediately after login.

4. Authentication State
   - Use onAuthStateChanged to monitor authentication.
   - Maintain authentication state across page refreshes.
   - Prevent unauthorized access to protected pages.
   - Display appropriate loading states.

5. Chatbot Integration
   - Connect authenticated users with their individual chat history.
   - Store conversations separately for each user in Firebase Firestore.
   - Restore previous conversations when users log in again.
   - Ensure users cannot access other users' conversations.

6. UI/UX
   - Add a professional Continue with Google button.
   - Preserve the existing chatbot design and responsive layout.
   - Show the user's avatar in the sidebar or profile section.
   - Add a clean sign-out option.

7. Security
   - Configure Firestore Security Rules.
   - Never expose private credentials.
   - Validate Firebase authentication on server-side protected routes and APIs.
   - Use Firebase ID token verification where server-side authentication is required.

**Final Instructions:**

- First inspect my existing project structure.
- Identify the current Next.js version and existing dependencies.
- Reuse existing components wherever possible.
- Install any required dependencies.
- Implement all necessary files and configurations.
- Do not use mock authentication or simulated login.
- Make Google Authentication fully functional with my actual Firebase project.
- Fix any errors and test the complete authentication flow.
- Do not damage existing chatbot features.