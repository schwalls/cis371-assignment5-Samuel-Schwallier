
<template>
  <main class="app-container">
    <header class="app-header">
      <h1>☕ Brew Portal in the Cloud</h1>
      <p>Create, customize and save your favorite beverages.</p>
    </header>

    <section class="auth-panel">
      <p v-if="!authReady">Checking login status...</p>

      <template v-else-if="beverageStore.user">
        <div>
          <strong>Signed in as</strong>
          <p>
            {{
              beverageStore.user.displayName ||
              beverageStore.user.email
            }}
          </p>
        </div>

        <button
          class="signout-button"
          :disabled="authBusy"
          @click="logout"
        >
          Sign out
        </button>
      </template>

      <template v-else>
        <p>Sign in to create and save your beverages.</p>

        <button
          class="google-button"
          :disabled="authBusy"
          @click="withGoogle"
        >
          Sign in with Google
        </button>
      </template>
    </section>

    <p
      v-if="message"
      class="message"
      role="status"
    >
      {{ message }}
    </p>

    <p
      v-if="beverageStore.initError"
      class="error-message"
      role="alert"
    >
      {{ beverageStore.initError }}
    </p>

    <p
      v-if="beverageStore.listenerError"
      class="error-message"
      role="alert"
    >
      {{ beverageStore.listenerError }}
    </p>

    <section class="beverage-panel">
      <div class="preview-panel">
        <h2>Beverage Preview</h2>

        <div class="mug-preview">
          <Beverage
            :isIced="beverageStore.currentTemp === 'Cold'"
          />
        </div>

        <h3>
          {{
            beverageStore.currentName ||
            "Your Custom Beverage"
          }}
        </h3>
      </div>

      <form
        class="controls-panel"
        @submit.prevent="makeBeverage"
      >
        <fieldset>
          <legend>Temperature</legend>

          <label
            v-for="temp in beverageStore.temps"
            :key="temp"
          >
            <input
              type="radio"
              name="temperature"
              :value="temp"
              v-model="beverageStore.currentTemp"
            />
            {{ temp }}
          </label>
        </fieldset>

        <fieldset>
          <legend>Base</legend>

          <label
            v-for="base in beverageStore.bases"
            :key="base.id"
          >
            <input
              type="radio"
              name="bases"
              :value="base"
              v-model="beverageStore.currentBase"
            />
            {{ base.name }}
          </label>
        </fieldset>

        <fieldset>
          <legend>Syrup</legend>

          <label
            v-for="syrup in beverageStore.syrups"
            :key="syrup.id"
          >
            <input
              type="radio"
              name="syrups"
              :value="syrup"
              v-model="beverageStore.currentSyrup"
            />
            {{ syrup.name }}
          </label>
        </fieldset>

        <fieldset>
          <legend>Creamer</legend>

          <label
            v-for="creamer in beverageStore.creamers"
            :key="creamer.id"
          >
            <input
              type="radio"
              name="creamers"
              :value="creamer"
              v-model="beverageStore.currentCreamer"
            />
            {{ creamer.name }}
          </label>
        </fieldset>

        <div class="name-field">
          <label for="beverage-name">Beverage Name</label>

          <input
            id="beverage-name"
            type="text"
            placeholder="Enter beverage name"
            v-model="beverageStore.currentName"
          />
        </div>

        <button
          type="submit"
          class="make-button"
          :disabled="
            !authReady ||
            !beverageStore.user ||
            saving ||
            authBusy
          "
        >
          {{ saving ? "Saving..." : "☕ Make Beverage" }}
        </button>

        <p
          v-if="!beverageStore.user"
          class="login-hint"
        >
          Sign in with Google to make and save a beverage.
        </p>
      </form>
    </section>

    <section
      v-if="
        beverageStore.user &&
        beverageStore.beverages.length > 0
      "
      class="saved-panel"
    >
      <h2>My Saved Beverages</h2>

      <div class="saved-list">
        <label
          v-for="beverage in beverageStore.beverages"
          :key="beverage.id"
          class="saved-beverage"
          :class="{
            selected:
              beverageStore.currentBeverage?.id ===
              beverage.id,
          }"
        >
          <input
            type="radio"
            name="saved-beverage"
            :checked="
              beverageStore.currentBeverage?.id ===
              beverage.id
            "
            @change="beverageStore.showBeverage(beverage)"
          />

          <div>
            <strong>{{ beverage.name }}</strong>

            <p>
              {{ beverage.temp }} ·
              {{ beverage.base.name }} ·
              {{ beverage.syrup.name }} ·
              {{ beverage.creamer.name }}
            </p>
          </div>
        </label>
      </div>
    </section>
  </main>
</template>

<script setup lang="ts">
import { ref, onUnmounted } from "vue";

import {
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
} from "firebase/auth";

import Beverage from "./components/Beverage.vue";
import { useBeverageStore } from "./stores/beverageStore";
import { auth } from "./firebase";

const beverageStore = useBeverageStore();

const message = ref("");
const authReady = ref(false);
const authBusy = ref(false);
const saving = ref(false);

function errorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "An unexpected error occurred.";
}

// Monitor Google authentication changes.
const unsubscribeAuth = onAuthStateChanged(
  auth,
  (user) => {
    message.value = "";

    beverageStore.setUser(user);

    authReady.value = true;
  },
  (error) => {
    beverageStore.setUser(null);

    authReady.value = true;

    message.value =
      "Authentication error: " + errorMessage(error);
  }
);

async function withGoogle() {
  authBusy.value = true;
  message.value = "";

  try {
    const provider = new GoogleAuthProvider();

    provider.setCustomParameters({
      prompt: "select_account",
    });

    const result = await signInWithPopup(auth, provider);

    message.value =
      `Welcome, ${
        result.user.displayName ||
        result.user.email ||
        "Beverage Maker"
      }!`;
  } catch (error) {
    console.error("Google sign-in error:", error);

    message.value =
      "Google sign-in failed: " + errorMessage(error);
  } finally {
    authBusy.value = false;
  }
}

async function logout() {
  authBusy.value = true;
  message.value = "";

  try {
    await signOut(auth);

    message.value = "You have been signed out.";
  } catch (error) {
    console.error("Sign-out error:", error);

    message.value =
      "Sign-out failed: " + errorMessage(error);
  } finally {
    authBusy.value = false;
  }
}

async function makeBeverage() {
  if (saving.value) {
    return;
  }

  const userId = beverageStore.user?.uid;

  saving.value = true;

  try {
    const result = await beverageStore.makeBeverage();

    if (beverageStore.user?.uid === userId) {
      message.value = result;
    }
  } finally {
    saving.value = false;
  }
}

onUnmounted(() => {
  unsubscribeAuth();
  beverageStore.setUser(null);
});
</script>

<style lang="scss">
* {
  box-sizing: border-box;
}

body,
html {
  margin: 0;
  min-height: 100%;
  font-family: Arial, Helvetica, sans-serif;
  background: linear-gradient(
    135deg,
    #4a2c1d,
    #956f5a
  );
  color: #38251c;
}

body {
  min-height: 100vh;
}

button,
input {
  font: inherit;
}

button {
  cursor: pointer;
  transition: background-color 0.2s;
}

button:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.app-container {
  width: min(100% - 32px, 1000px);
  margin: 0 auto;
  padding: 32px 0;
}

.app-header {
  color: #fff;
  text-align: center;
  margin-bottom: 24px;

  h1 {
    margin: 0 0 10px;
    font-size: clamp(25px, 4vw, 36px);
  }

  p {
    margin: 0;
    color: #f0e2d6;
  }
}

.auth-panel,
.beverage-panel,
.saved-panel {
  background: #fffaf5;
  border-radius: 14px;
  padding: 24px;
  margin-bottom: 20px;
  box-shadow: 0 5px 20px rgba(0, 0, 0, 0.15);
}

.auth-panel {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 16px;

  p {
    margin: 5px 0;
  }
}

.google-button,
.signout-button,
.make-button {
  border: none;
  border-radius: 8px;
  padding: 12px 20px;
  font-weight: bold;
}

.google-button {
  background: #4285f4;
  color: white;
}

.google-button:hover:not(:disabled) {
  background: #3367d6;
}

.signout-button {
  background: #e9ded4;
  color: #4a2c1d;
}

.make-button {
  width: 100%;
  background: #6e4228;
  color: white;
  margin-top: 16px;
}

.make-button:hover:not(:disabled) {
  background: #4a2c1d;
}

.beverage-panel {
  display: grid;
  grid-template-columns: 1fr 1.3fr;
  gap: 28px;
}

.preview-panel {
  text-align: center;
  background: #f2e8df;
  border-radius: 12px;
  padding: 24px 12px;

  h2 {
    margin-top: 0;
    font-size: 22px;
  }

  h3 {
    overflow-wrap: anywhere;
  }
}

.mug-preview {
  padding-top: 65px;
  min-height: 250px;
}

.controls-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

fieldset {
  border: 1px solid #ddcbbd;
  border-radius: 8px;
  padding: 12px;
  margin: 0;

  legend {
    font-weight: bold;
    padding: 0 6px;
  }

  label {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    margin: 5px 12px 5px 0;
    cursor: pointer;
  }
}

input[type="radio"] {
  accent-color: #6e4228;
}

.name-field {
  display: flex;
  flex-direction: column;
  gap: 8px;

  label {
    font-weight: bold;
  }

  input {
    width: 100%;
    border: 1px solid #ddcbbd;
    border-radius: 8px;
    padding: 12px;
    background: white;
  }
}

.login-hint {
  font-size: 13px;
  text-align: center;
  color: #796456;
  margin: 0;
}

.message,
.error-message {
  background: #fff3df;
  color: #50351f;
  border-left: 4px solid #a77a42;
  padding: 14px;
  border-radius: 6px;
  overflow-wrap: anywhere;
}

.error-message {
  background: #ffe8e8;
  border-left-color: #b83232;
  color: #8a2525;
}

.saved-panel {
  h2 {
    margin-top: 0;
  }
}

.saved-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.saved-beverage {
  display: flex;
  align-items: center;
  gap: 14px;
  border: 1px solid #ddcbbd;
  border-radius: 8px;
  padding: 14px;
  cursor: pointer;

  strong {
    overflow-wrap: anywhere;
  }

  p {
    font-size: 14px;
    margin: 5px 0 0;
    color: #796456;
  }

  &.selected {
    border-color: #6e4228;
    background: #f2e8df;
  }
}

@media (max-width: 700px) {
  .beverage-panel {
    grid-template-columns: 1fr;
  }

  .auth-panel {
    flex-direction: column;
    align-items: stretch;
  }

  .app-container {
    padding: 16px 0;
  }
}
</style>
