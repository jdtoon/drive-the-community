import "@final-third/design-tokens/fonts.css";
import "@final-third/design-tokens/tokens.css";
import { mount } from "svelte";
import ShowcaseApp from "./ShowcaseApp.svelte";

const target = document.getElementById("app");
if (!target) {
  throw new Error("Showcase mount target #app not found");
}

mount(ShowcaseApp, { target });
