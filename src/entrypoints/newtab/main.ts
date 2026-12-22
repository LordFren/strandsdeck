import "@/lib/zod-setup";
import { mount } from "svelte";
import "@/lib/styles.css";
import App from "@/components/App.svelte";

mount(App, { target: document.getElementById("app")! });
