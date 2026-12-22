import "@/lib/zod-setup";
import { mount } from "svelte";
import "@/lib/styles.css";
import Options from "./Options.svelte";

mount(Options, { target: document.getElementById("app")! });
