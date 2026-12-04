
import { defineStore } from "pinia";
import { markRaw } from "vue";

import type {
  BaseBeverageType,
  CreamerType,
  SyrupType,
  BeverageType,
} from "../types/beverage";

import type { User } from "firebase/auth";
import type { Unsubscribe } from "firebase/firestore";

import tempretures from "../data/tempretures.json";
import db from "../firebase.ts";

import {
  collection,
  getDocs,
  setDoc,
  doc,
  query,
  where,
  onSnapshot,
} from "firebase/firestore";

let unsubscribeBeverages: Unsubscribe | null = null;
let listenerVersion = 0;

async function loadIngredients(
  collectionName: string
): Promise<BaseBeverageType[]> {
  const snapshot = await getDocs(
    collection(db, collectionName)
  );

  return snapshot.docs.map((item) => ({
    id: item.id,
    name: item.data().name,
    color: item.data().color,
  }));
}

export const useBeverageStore = defineStore("BeverageStore", {
  state: () => ({
    temps: tempretures,
    currentTemp: tempretures[0],

    bases: [] as BaseBeverageType[],
    currentBase: null as BaseBeverageType | null,

    syrups: [] as SyrupType[],
    currentSyrup: null as SyrupType | null,

    creamers: [] as CreamerType[],
    currentCreamer: null as CreamerType | null,

    beverages: [] as BeverageType[],
    currentBeverage: null as BeverageType | null,

    currentName: "",

    user: null as User | null,

    initError: "",
    listenerError: "",
  }),

  actions: {
    async init() {
      this.initError = "";

      try {
        const [bases, creamers, syrups] =
          await Promise.all([
            loadIngredients("bases"),
            loadIngredients("creamers"),
            loadIngredients("syrups"),
          ]);

        this.bases = bases;
        this.creamers = creamers;
        this.syrups = syrups;

        this.resetSelections();
      } catch (error) {
        console.error("Error loading ingredients:", error);

        this.initError =
          "Unable to load ingredients from Firestore.";
      }
    },

    resetSelections() {
      this.currentTemp = this.temps[0];

      this.currentBase =
        this.bases.find((item) => item.id === "b1") ??
        this.bases[0] ??
        null;

      this.currentCreamer =
        this.creamers.find((item) => item.id === "c1") ??
        this.creamers[0] ??
        null;

      this.currentSyrup =
        this.syrups.find((item) => item.id === "s1") ??
        this.syrups[0] ??
        null;

      this.currentName = "";
      this.currentBeverage = null;
    },

    setUser(user: User | null) {
      // Stop listening to the previous user's beverages.
      listenerVersion++;

      if (unsubscribeBeverages) {
        unsubscribeBeverages();
        unsubscribeBeverages = null;
      }

      // Clear previous user data.
      this.user = user ? markRaw(user) : null;
      this.beverages = [];
      this.listenerError = "";
      this.resetSelections();

      // Do not load beverages when signed out.
      if (!user) {
        return;
      }

      const version = listenerVersion;

      // Only retrieve beverages belonging to this user.
      const beverageQuery = query(
        collection(db, "beverages"),
        where("userId", "==", user.uid)
      );

      unsubscribeBeverages = onSnapshot(
        beverageQuery,
        (snapshot) => {
          if (version !== listenerVersion) {
            return;
          }

          this.listenerError = "";

          this.beverages = snapshot.docs.map(
            (document) => ({
              ...(document.data() as BeverageType),
              id: document.id,
            })
          );

          if (this.beverages.length === 0) {
            this.currentBeverage = null;
            return;
          }

          // Keep the current selection if it still exists.
          const selected = this.beverages.find(
            (beverage) =>
              beverage.id === this.currentBeverage?.id
          );

          if (selected) {
            this.currentBeverage = selected;
          } else {
            this.showBeverage(this.beverages[0]);
          }
        },
        (error) => {
          if (version !== listenerVersion) {
            return;
          }

          console.error("Error loading beverages:", error);

          this.beverages = [];
          this.currentBeverage = null;
          this.listenerError =
            "Unable to load your saved beverages.";
        }
      );
    },

    async makeBeverage(): Promise<string> {
      if (!this.user) {
        return "No user logged in, please sign in first.";
      }

      if (
        !this.currentName.trim() ||
        !this.currentTemp ||
        !this.currentBase ||
        !this.currentCreamer ||
        !this.currentSyrup
      ) {
        return "Please complete all beverage options and the name before making a beverage.";
      }

      const version = listenerVersion;

      try {
        // Generate a unique Firestore document ID.
        const beverageRef = doc(
          collection(db, "beverages")
        );

        const beverage: BeverageType = {
          id: beverageRef.id,
          name: this.currentName.trim(),
          temp: this.currentTemp,
          base: { ...this.currentBase },
          syrup: { ...this.currentSyrup },
          creamer: { ...this.currentCreamer },
          userId: this.user.uid,
        };

        // Save the beverage to Firestore.
        await setDoc(beverageRef, beverage);

        // Do not restore data if the user has signed out.
        if (version !== listenerVersion) {
          return "Beverage saved.";
        }

        // Update the UI immediately without duplicates.
        if (
          !this.beverages.some(
            (item) => item.id === beverage.id
          )
        ) {
          this.beverages.push(beverage);
        }

        this.showBeverage(beverage);

        return `Beverage ${beverage.name} made successfully!`;
      } catch (error) {
        console.error("Error saving beverage:", error);

        return "Unable to save beverage. Please try again.";
      }
    },

    showBeverage(beverage: BeverageType) {
      this.currentBeverage = beverage;
      this.currentName = beverage.name;
      this.currentTemp = beverage.temp;
      this.currentBase = beverage.base;
      this.currentSyrup = beverage.syrup;
      this.currentCreamer = beverage.creamer;
    },
  },
});
