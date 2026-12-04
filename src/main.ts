
import { createApp } from "vue";
import { createPinia } from "pinia";

import "./styles/mug.scss";

import App from "./App.vue";
import { useBeverageStore } from "./stores/beverageStore";

async function bootstrap() {
  const app = createApp(App);
  const pinia = createPinia();

  app.use(pinia);

  const beverageStore = useBeverageStore(pinia);

  // Load ingredients before rendering the app.
  await beverageStore.init();

  app.mount("#app");
}

bootstrap();
