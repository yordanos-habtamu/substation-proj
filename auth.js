// Firebase Authentication Helper Functions



// Check if user is authenticated and redirect if not
function checkAuth() {
  return new Promise((resolve, reject) => {
    // Add a small delay to ensure Firebase Auth has initialized
    setTimeout(() => {
      firebase.auth().onAuthStateChanged((user) => {
        if (user) {
          // User is signed in
          console.log("User is authenticated:", user.email)
          resolve(user)
        } else {
          // No user is signed in, redirect to login
          console.log("User is not authenticated, redirecting to login")
          window.location.href = "login.html"
          reject(new Error("User not authenticated"))
        }
      })
    }, 500)
  })
}

// Logout function
function logout() {
  firebase
    .auth()
    .signOut()
    .then(() => {
      console.log("User signed out successfully")
      window.location.href = "login.html"
    })
    .catch((error) => {
      console.error("Error signing out:", error)
      alert("Failed to sign out. Please try again.")
    })
}

// Get current user
function getCurrentUser() {
  return firebase.auth().currentUser
}

// Check if user is already logged in (for login/register pages)
function redirectIfAuthenticated() {
  firebase.auth().onAuthStateChanged((user) => {
    if (user) {
      // User is already signed in, redirect to dashboard
      console.log("User already authenticated, redirecting to dashboard")
      window.location.href = "index.html"
    }
  })
}

// Update user profile
function updateUserProfile(displayName, photoURL = null) {
  const user = firebase.auth().currentUser

  if (user) {
    return user.updateProfile({
      displayName: displayName,
      photoURL: photoURL,
    })
  } else {
    return Promise.reject(new Error("No user is signed in"))
  }
}

// Update user email
function updateUserEmail(newEmail) {
  const user = firebase.auth().currentUser

  if (user) {
    return user.updateEmail(newEmail)
  } else {
    return Promise.reject(new Error("No user is signed in"))
  }
}

// Update user password
function updateUserPassword(newPassword) {
  const user = firebase.auth().currentUser

  if (user) {
    return user.updatePassword(newPassword)
  } else {
    return Promise.reject(new Error("No user is signed in"))
  }
}

// Send password reset email
function sendPasswordResetEmail(email) {
  return firebase.auth().sendPasswordResetEmail(email)
}

// Delete user account
function deleteUserAccount() {
  const user = firebase.auth().currentUser

  if (user) {
    return user.delete()
  } else {
    return Promise.reject(new Error("No user is signed in"))
  }
}
